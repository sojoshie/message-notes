import PDFKit

/// Words on each page as [x0, x1, bottomY, height, italic, text]; y grows downward. The page does the outline parsing.
func pdfWords(_ url: URL) -> [String: Any]? {
    guard let doc = PDFDocument(url: url), !doc.isLocked else { return nil }
    let word = try! NSRegularExpression(pattern: "\\S+")
    var pages: [[[Any]]] = []
    for i in 0..<doc.pageCount {
        var out: [[Any]] = []
        if let p = doc.page(at: i), let a = p.attributedString {
            let top = p.bounds(for: .mediaBox).maxY
            let s = a.string as NSString
            for m in word.matches(in: a.string, range: NSRange(location: 0, length: s.length)) {
                // split a word where it changes between upright and italic
                var parts: [(NSRange, Bool)] = []
                a.enumerateAttribute(.font, in: m.range) { f, r, _ in
                    let f = f as? NSFont
                    let it =
                        f.map {
                            $0.fontDescriptor.symbolicTraits.contains(.italic)
                                || $0.fontName.localizedCaseInsensitiveContains("ital")
                        } ?? false
                    if let l = parts.last, l.1 == it {
                        parts[parts.count - 1].0.length += r.length
                    } else {
                        parts.append((r, it))
                    }
                }
                for (r, it) in parts {
                    guard let b = p.selection(for: r)?.bounds(for: p), b.width.isFinite, !b.isNull else { continue }
                    out.append([
                        Double(b.minX), Double(b.maxX), Double(top - b.minY), Double(b.height), it,
                        s.substring(with: r),
                    ])
                }
            }
        }
        pages.append(out)
    }
    let at = doc.documentAttributes ?? [:]
    return [
        "pages": pages, "title": at[PDFDocumentAttribute.subjectAttribute] as? String ?? "",
        "file": url.deletingPathExtension().lastPathComponent,
    ]
}

/// Notes someone typed elsewhere: plain text as it is, and Word or RTF as simple HTML with list markers kept in the text.
func typedNotes(_ url: URL) -> [String: Any]? {
    switch url.pathExtension.lowercased() {
    case "txt", "md":
        var e = String.Encoding.utf8
        return (try? String(contentsOf: url, usedEncoding: &e)).map { ["text": $0] }
    case "html", "htm":
        var e = String.Encoding.utf8
        return (try? String(contentsOf: url, usedEncoding: &e)).map { ["html": $0] }
    case "pdf":
        guard let d = PDFDocument(url: url), !d.isLocked else { return nil }
        return ["text": (0..<d.pageCount).compactMap { d.page(at: $0)?.string }.joined(separator: "\n")]
    default:
        guard let a = try? NSAttributedString(url: url, options: [:], documentAttributes: nil) else { return nil }
        let esc = { (s: String) in
            s.replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "<", with: "&lt;")
                .replacingOccurrences(of: ">", with: "&gt;")
        }
        let s = a.string as NSString
        var out = ""
        var at = 0
        while at < s.length {
            let p = s.paragraphRange(for: NSRange(location: at, length: 0))
            at = NSMaxRange(p)
            let style = a.attribute(.paragraphStyle, at: p.location, effectiveRange: nil) as? NSParagraphStyle
            var depth = style?.textLists.count ?? 0
            var body = p
            var mark = ""
            // "\t•\ttext" or "\tA.\ttext": the marker the word processor drew
            let line = s.substring(with: p)
            if depth > 0, line.hasPrefix("\t"), let end = line.dropFirst().firstIndex(of: "\t") {
                mark = String(line[line.index(after: line.startIndex)..<end])
                let n = (line[...end] as Substring).utf16.count
                body = NSRange(location: p.location + n, length: p.length - n)
            }
            if mark.rangeOfCharacter(from: .alphanumerics) == nil {
                mark = ""
            } else {
                depth = 0
                if !mark.hasSuffix(".") && !mark.hasSuffix(")") { mark += "." }
            }
            var h = esc(mark.isEmpty ? "" : mark + " ")
            a.enumerateAttributes(in: body) { k, r, _ in
                var t = esc(
                    s.substring(with: r).replacingOccurrences(of: "\n", with: "").replacingOccurrences(
                        of: "\u{2028}", with: "\n")
                ).replacingOccurrences(of: "\n", with: "<br>")
                if t.trimmingCharacters(in: .whitespaces).isEmpty {
                    h += t
                    return
                }
                let f = (k[.font] as? NSFont)?.fontDescriptor.symbolicTraits ?? []
                if f.contains(.bold) { t = "<b>\(t)</b>" }
                if f.contains(.italic) { t = "<i>\(t)</i>" }
                if (k[.underlineStyle] as? Int ?? 0) != 0 { t = "<u>\(t)</u>" }
                h += t
            }
            out +=
                String(repeating: "<ul>", count: depth) + (depth > 0 ? "<li>\(h)</li>" : "<div>\(h)</div>")
                + String(repeating: "</ul>", count: depth)
        }
        return ["html": out]
    }
}
