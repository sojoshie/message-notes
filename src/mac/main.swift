import Cocoa
import UniformTypeIdentifiers
import WebKit

// Shows index.html and keeps the notes in ordinary files on this Mac. No network access is used.
let fm = FileManager.default
let env = ProcessInfo.processInfo.environment
let dir =
    env["MESSAGE_NOTES_DIR"].map { URL(fileURLWithPath: $0) }
    ?? fm.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("Message Notes")
let libFile = dir.appendingPathComponent("library.json")
let first = "w2027"  // matches FIRST in library.js
/// The first training keeps its notes where they have always been; each imported one has its own folder.
func home(_ id: String) -> URL {
    id == first ? dir : dir.appendingPathComponent("Trainings").appendingPathComponent(id)
}
func okID(_ s: Any?) -> String? {
    guard let s = s as? String, s.range(of: "^[a-z0-9]{1,40}$", options: .regularExpression) != nil else { return nil }
    return s
}

func valid(_ u: URL) -> String? {
    guard let d = try? Data(contentsOf: u), let o = try? JSONSerialization.jsonObject(with: d),
        o is [String: Any] || o is [Any]
    else { return nil }
    return String(data: d, encoding: .utf8)
}
func stamp(_ f: String) -> String {
    let x = DateFormatter()
    x.locale = Locale(identifier: "en_US_POSIX")
    x.dateFormat = f
    return x.string(from: Date())
}

#if SELFTEST
    final class Win: NSWindow {
        override var isKeyWindow: Bool { true }
        override var isMainWindow: Bool { true }
    }
#else
    typealias Win = NSWindow
#endif
final class Web: WKWebView {
    #if SELFTEST
        override func acceptsFirstMouse(for e: NSEvent?) -> Bool { true }
    #endif
    // Quotes and marks have their own undo in the page, so Undo asks the page first, then the editor.
    @objc func undo(_ s: Any?) {
        #if SELFTEST
            print("undo sent by", s.map { String(describing: type(of: $0)) } ?? "none")
        #endif
        step(false)
    }
    @objc func redo(_ s: Any?) { step(true) }
    private func step(_ back: Bool) {
        evaluateJavaScript("pageUndo(\(back))") { [weak self] r, _ in
            if r as? Bool == true { return }
            guard let u = self?.undoManager else { return }
            if back { if u.canRedo { u.redo() } } else if u.canUndo { u.undo() }
        }
    }
}

/// Syncing with the iPhone: files in Scriptable's iCloud Drive folder, used only after you turn it on in Settings.
/// Slow file work (iCloud may have to download first) stays off the main thread, one job at a time.
final class Phone {
    let q = DispatchQueue(label: "phone"), conf = dir.appendingPathComponent("iphone.json")
    var seen: [String: String] = [:], c: [String: Any]
    init() {
        c = valid(conf).flatMap { try? JSONSerialization.jsonObject(with: Data($0.utf8)) } as? [String: Any] ?? [:]
    }
    var on: Bool { c["on"] as? Bool == true }
    var standard: URL {
        env["MESSAGE_NOTES_PHONE"].map { URL(fileURLWithPath: $0) }
            ?? fm.homeDirectoryForCurrentUser.appendingPathComponent(
                "Library/Mobile Documents/iCloud~dk~simonbs~Scriptable/Documents")
    }
    var folder: URL { (c["folder"] as? String).map { URL(fileURLWithPath: $0) } ?? standard }
    var found: Bool {
        var d: ObjCBool = false
        return fm.fileExists(atPath: folder.path, isDirectory: &d) && d.boolValue
    }
    var share: URL { folder.appendingPathComponent("Message Notes") }
    var dev: String {
        if let d = c["dev"] as? String, d.hasPrefix("mac") { return d }
        let d = "mac" + UUID().uuidString.prefix(8).lowercased()
        set("dev", d)
        return d
    }
    func set(_ k: String, _ v: Any?) {
        c[k] = v
        if let d = try? JSONSerialization.data(withJSONObject: c) { try? d.write(to: conf, options: .atomic) }
    }
    func put(_ s: String, _ u: URL) throws {
        if (try? String(contentsOf: u, encoding: .utf8)) == s { return }
        try fm.createDirectory(at: u.deletingLastPathComponent(), withIntermediateDirectories: true)
        try s.write(to: u, atomically: true, encoding: .utf8)
    }
    /// The script, the page and the outlines. Written only when they differ from what is there.
    func files() throws {
        guard found else {
            throw NSError(
                domain: "phone", code: 1,
                userInfo: [NSLocalizedDescriptionKey: "Scriptable’s iCloud folder isn’t on this Mac yet."])
        }
        let res = Bundle.main.resourceURL!
        try put(
            String(contentsOf: res.appendingPathComponent("scriptable.js"), encoding: .utf8),
            folder.appendingPathComponent("Message Notes.js"))
        try put(
            String(contentsOf: res.appendingPathComponent("index.html"), encoding: .utf8),
            share.appendingPathComponent("app.html"))
        let lib =
            valid(libFile).flatMap { try? JSONSerialization.jsonObject(with: Data($0.utf8)) } as? [String: Any] ?? [:]
        var list: [[String: Any]] = []
        var guides: [String] = []
        for t in lib["trainings"] as? [[String: Any]] ?? [] {
            if let id = okID(t["id"]), let o = valid(home(id).appendingPathComponent("outline.json")) {
                list.append(t)
                try put(o, share.appendingPathComponent(id).appendingPathComponent("outline.json"))
                if let g = valid(home(id).appendingPathComponent("guide.json")) {
                    try put(g, share.appendingPathComponent(id).appendingPathComponent("guide.json"))
                    guides.append(id)
                }
            }
        }
        let o: [String: Any] = [
            "trainings": list, "guides": guides, "active": lib["active"] ?? "", "fonts": lib["fonts"] ?? [:],
            "theme": (lib["ui"] as? [String: Any])?["theme"] ?? "light",
        ]
        try put(
            String(data: JSONSerialization.data(withJSONObject: o, options: [.sortedKeys]), encoding: .utf8)!,
            share.appendingPathComponent("trainings.json"))
    }
    /// A copy of every training's notes as they were before syncing began.
    func keepCopies() {
        for id in [first]
            + ((try? fm.contentsOfDirectory(atPath: dir.appendingPathComponent("Trainings").path)) ?? []).compactMap({
                okID($0)
            })
        {
            let n = home(id).appendingPathComponent("notes.json")
            if valid(n) != nil {
                try? fm.copyItem(
                    at: n, to: home(id).appendingPathComponent("notes-before-iphone-\(stamp("yyyy-MM-dd-HHmmss")).json")
                )
            }
        }
    }
    func open(_ id: String) -> [String: Any]? {
        guard on else { return nil }
        seen = [:]
        try? files()
        return [
            "dev": dev,
            "mine": valid(home(id).appendingPathComponent("sync.json")) ?? valid(
                share.appendingPathComponent(id).appendingPathComponent(dev + ".json")) as Any? ?? NSNull(),
        ]
    }
    func put(_ id: String, _ s: String) throws {
        guard on else { return }
        try s.write(to: home(id).appendingPathComponent("sync.json"), atomically: true, encoding: .utf8)
        try files()
        try s.write(
            to: share.appendingPathComponent(id).appendingPathComponent(dev + ".json"), atomically: true,
            encoding: .utf8)
    }
    func get(_ id: String) throws -> [[String: String]] {
        guard on else { return [] }
        guard found else {
            throw NSError(
                domain: "phone", code: 1,
                userInfo: [NSLocalizedDescriptionKey: "Scriptable’s iCloud folder is missing."])
        }
        let d = share.appendingPathComponent(id)
        var out: [[String: String]] = []
        for n in (try? fm.contentsOfDirectory(atPath: d.path)) ?? [] {
            let name = n.hasPrefix(".") && n.hasSuffix(".icloud") ? String(n.dropFirst().dropLast(7)) : n
            if name != n {
                try? fm.startDownloadingUbiquitousItem(at: d.appendingPathComponent(name))
                continue
            }
            guard name.range(of: "^(mac|phone)[a-z0-9]+\\.json$", options: .regularExpression) != nil,
                name != dev + ".json", let s = valid(d.appendingPathComponent(name)), seen[id + name] != s
            else { continue }
            seen[id + name] = s
            out.append(["name": name, "json": s])
        }
        return out
    }
}
let phone = Phone()
let talk = Talk()

let bibleHost = "text.recoveryversion.bible"
final class App: NSObject, NSApplicationDelegate, WKScriptMessageHandlerWithReply, WKUIDelegate, WKNavigationDelegate,
    NSWindowDelegate
{
    var win: NSWindow!, web: WKWebView!, titleWatch: NSKeyValueObservation?

    func applicationDidFinishLaunching(_ n: Notification) {
        // the page fixes spelling itself, so that Settings can turn it off and the outline's words are left alone
        UserDefaults.standard.set(false, forKey: "WebAutomaticSpellingCorrectionEnabled")
        let c = WKWebViewConfiguration()
        c.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "app")
        inject(c.userContentController)
        web = Web(frame: .zero, configuration: c)
        web.uiDelegate = self
        web.navigationDelegate = self
        titleWatch = web.observe(\.title) { [weak self] w, _ in
            if let t = w.title, !t.isEmpty {
                self?.win?.title = t
                DispatchQueue.main.async { self?.placeButtons() }
            }
        }
        win = Win(
            contentRect: NSRect(x: 0, y: 0, width: 1380, height: 860),
            styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered,
            defer: false)
        win.titlebarAppearsTransparent = true
        win.titleVisibility = .hidden
        win.delegate = self
        win.title = "Message Notes"
        win.minSize = NSSize(width: 560, height: 420)
        win.contentView = web
        win.center()
        win.setFrameAutosaveName("main")
        win.isReleasedWhenClosed = false
        #if SELFTEST
            win.orderBack(nil)
            win.makeKey()  // stay out of the way while testing
        #else
            win.makeKeyAndOrderFront(nil)
            NSApp.activate(ignoringOtherApps: true)
        #endif
        let page = Bundle.main.url(forResource: "index", withExtension: "html")!
        web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
        win.makeFirstResponder(web)
    }

    /// Hands the page the open training's outline and notes before it loads.
    func inject(_ u: WKUserContentController) {
        let lib = valid(libFile)
        let obj = lib.flatMap { try? JSONSerialization.jsonObject(with: Data($0.utf8)) } as? [String: Any]
        if lib == nil && fm.fileExists(atPath: libFile.path) {
            try? fm.copyItem(
                at: libFile, to: dir.appendingPathComponent("library-damaged-\(stamp("yyyyMMdd-HHmmss")).json"))
        }
        let kept =
            ([first]
            + ((try? fm.contentsOfDirectory(atPath: dir.appendingPathComponent("Trainings").path)) ?? []).compactMap {
                okID($0)
            }.sorted()).filter { fm.fileExists(atPath: home($0).appendingPathComponent("outline.json").path) }
        var id = ""
        var outline: String?
        for i in [okID(obj?["active"])].compactMap({ $0 }) + kept {
            if let o = valid(home(i).appendingPathComponent("outline.json")) {
                id = i
                outline = o
                break
            }
        }
        if id.isEmpty { try? fm.createDirectory(at: dir, withIntermediateDirectories: true) }
        let h = id.isEmpty ? dir.appendingPathComponent("none") : home(id)
        let file = h.appendingPathComponent("notes.json")
        let backups = h.appendingPathComponent("Backups")
        if !id.isEmpty { try? fm.createDirectory(at: backups, withIntermediateDirectories: true) }
        var saved = "null"
        var problem = "null"
        if let s = valid(file) {
            saved = s
        } else if fm.fileExists(atPath: file.path) {
            try? fm.copyItem(at: file, to: h.appendingPathComponent("notes-damaged-\(stamp("yyyyMMdd-HHmmss")).json"))
            problem = "\"Your notes file could not be read, and no backup was found. The old file was kept.\""
            let all = ((try? fm.contentsOfDirectory(atPath: backups.path)) ?? []).filter { $0.hasSuffix(".json") }
                .sorted().reversed()
            for b in all {
                if let s = valid(backups.appendingPathComponent(b)) {
                    saved = s
                    problem = "\"Your notes file could not be read, so the latest automatic backup was opened.\""
                    break
                }
            }
        }
        u.removeAllUserScripts()
        u.addUserScript(
            WKUserScript(
                source:
                    "window.__LIB__=\(lib ?? "null");window.__OUTLINE__=\(outline ?? "null");window.__GUIDE__=\(valid(h.appendingPathComponent("guide.json")) ?? "null");window.__T__=\"\(id)\";window.__IDS__=[\(kept.map { "\"\($0)\"" }.joined(separator: ","))];window.__SAVED__=\(saved);window.__PROBLEM__=\(problem);",
                injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    func userContentController(
        _ u: WKUserContentController, didReceive m: WKScriptMessage, replyHandler r: @escaping (Any?, String?) -> Void
    ) {
        guard let b = m.body as? [String: Any], let op = b["op"] as? String else { return r(nil, "bad message") }
        switch op {
        case "save":
            guard let s = b["json"] as? String, let id = okID(b["id"]) else { return r(nil, "no notes") }
            let file = home(id).appendingPathComponent("notes.json")
            let backups = home(id).appendingPathComponent("Backups")
            do {
                // one backup every ten minutes while you write; the newest 500 are kept
                let bk = backups.appendingPathComponent("notes-\(stamp("yyyy-MM-dd-HHmm").dropLast())0.json")
                if valid(file) != nil && !fm.fileExists(atPath: bk.path) {
                    try? fm.copyItem(at: file, to: bk)
                    let old = ((try? fm.contentsOfDirectory(atPath: backups.path)) ?? []).filter {
                        $0.hasPrefix("notes-")
                    }.sorted().dropLast(500)
                    for o in old { try? fm.removeItem(at: backups.appendingPathComponent(o)) }
                }
                try s.write(to: file, atomically: true, encoding: .utf8)
                r(true, nil)
            } catch { r(nil, error.localizedDescription) }
        case "lib":
            do {
                try (b["json"] as? String ?? "").write(to: libFile, atomically: true, encoding: .utf8)
                r(true, nil)
            } catch { r(nil, error.localizedDescription) }
        case "pickPDF":
            let read = { (url: URL) in
                DispatchQueue.global(qos: .userInitiated).async {
                    let x = pdfWords(url)
                    DispatchQueue.main.async { x == nil ? r(nil, "unreadable") : r(x, nil) }
                }
            }
            #if SELFTEST
                if let f = env["TEST_IMPORT"] { return read(URL(fileURLWithPath: f)) }
            #endif
            let o = NSOpenPanel()
            o.allowedContentTypes = [.pdf]
            o.message = "Choose the training outline PDF"
            o.beginSheetModal(for: win) { x in if x == .OK, let u = o.url { read(u) } else { r(nil, nil) } }
        case "pickNotes":
            let read = { (u: URL) in if let x = typedNotes(u) { r(x, nil) } else { r(nil, "unreadable") } }
            #if SELFTEST
                if let f = env["TEST_NOTES"] { return read(URL(fileURLWithPath: f)) }
            #endif
            let o = NSOpenPanel()
            o.allowedContentTypes = ["docx", "doc", "odt", "rtf", "rtfd", "txt", "md", "html", "htm", "pdf"].compactMap
            { UTType(filenameExtension: $0) }
            o.message = "Choose the notes to import"
            o.beginSheetModal(for: win) { x in if x == .OK, let u = o.url { read(u) } else { r(nil, nil) } }
        case "syncOpen", "syncPut", "syncGet":
            guard let id = okID(b["id"]) else { return r(nil, "bad training") }
            let s = b["json"] as? String
            phone.q.async {
                var v: Any?
                var bad: String?
                do {
                    if op == "syncOpen" {
                        v = phone.open(id)
                    } else if op == "syncGet" {
                        v = try phone.get(id)
                    } else {
                        try phone.put(id, s ?? "")
                        v = true
                    }
                } catch { bad = error.localizedDescription }
                DispatchQueue.main.async { bad == nil ? r(v, nil) : r(nil, bad) }
            }
        case "phone":
            let act = b["do"] as? String ?? ""
            let work = {
                phone.q.async {
                    var bad: String?
                    if act == "on" {
                        do {
                            phone.keepCopies()
                            try phone.files()
                            phone.set("on", true)
                        } catch { bad = error.localizedDescription }
                    } else if act == "off" {
                        phone.set("on", false)
                    }
                    let v: [String: Any] = ["on": phone.on, "found": phone.found]
                    DispatchQueue.main.async { bad == nil ? r(v, nil) : r(nil, bad) }
                }
            }
            guard act == "pick" else { return work() }
            let o = NSOpenPanel()
            o.canChooseDirectories = true
            o.canChooseFiles = false
            o.message = "Choose the Scriptable folder in iCloud Drive"
            o.prompt = "Choose"
            o.beginSheetModal(for: win) { x in
                if x == .OK, let u = o.url { phone.q.sync { phone.set("folder", u.path) } }
                work()
            }
        case "talk":
            guard let id = okID(b["id"]), let t = okID(b["training"]) else { return r(nil, "bad recording") }
            switch b["do"] as? String {
            case "start":
                talk.send = { [weak self] o in
                    self?.web.callAsyncJavaScript(
                        "window.talkEvent(o)", arguments: ["o": o], in: nil, in: .page, completionHandler: nil)
                }
                talk.start(t, id, b["words"] as? [String] ?? []) { r($0, $1) }
            case "stop": talk.stop { r($0, nil) }
            case "play":
                if let s = talk.play(t, id) { r(s, nil) } else { r(nil, "no recording") }
            case "hush":
                talk.hush()
                r(true, nil)
            case "remove":
                talk.remove(t, id)
                r(true, nil)
            default:
                talk.cancel(t, id)
                r(true, nil)
            }
        case "menu":
            r(true, nil)
            specs = b["menus"] as? [[String: Any]] ?? []
            buildMenus()
        case "spell":  // the Mac's own checker, which works offline
            guard let s = b["word"] as? String, !s.isEmpty, s.count < 60 else { return r(nil, "no word") }
            let c = NSSpellChecker.shared
            let all = NSRange(location: 0, length: (s as NSString).length)
            let bad = c.checkSpelling(of: s, startingAt: 0).length > 0
            if b["part"] as? Bool == true {
                let l = c.completions(
                    forPartialWordRange: all, in: s, language: c.language(), inSpellDocumentWithTag: 0)
                return r(["more": Array((l ?? []).prefix(6)), "whole": !bad], nil)
            }
            let fix = c.correction(forWordRange: all, in: s, language: c.language(), inSpellDocumentWithTag: 0)
            r(["bad": bad, "fix": fix ?? ""], nil)
        case "bible":  // only pages of the Recovery Version site, nothing else
            guard let p = b["path"] as? String,
                p.range(
                    of: "^([0-9]{2}_[A-Za-z0-9]+_[0-9]{1,3}|RcV)\\.htm(#[A-Za-z]+[0-9]+-[0-9]+)?$",
                    options: .regularExpression) != nil, let u = URL(string: "https://\(bibleHost)/" + p)
            else { return r(nil, "bad address") }
            r(true, nil)
            openBible(u)
        case "drag":
            r(true, nil)
            if NSEvent.pressedMouseButtons & 1 == 1,
                let e = NSEvent.mouseEvent(
                    with: .leftMouseDown, location: win.mouseLocationOutsideOfEventStream, modifierFlags: [],
                    timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: win.windowNumber, context: nil,
                    eventNumber: 0, clickCount: 1, pressure: 1)
            {
                win.performDrag(with: e)
            }
        case "zoomwin":
            r(true, nil)
            if UserDefaults.standard.string(forKey: "AppleActionOnDoubleClick") == "Minimize" {
                win.performMiniaturize(nil)
            } else {
                win.performZoom(nil)
            }
        case "add":
            guard let id = okID(b["id"]), id != first, let s = b["outline"] as? String,
                !fm.fileExists(atPath: home(id).path)
            else { return r(nil, "bad training") }
            do {
                try fm.createDirectory(at: home(id), withIntermediateDirectories: true)
                try s.write(to: home(id).appendingPathComponent("outline.json"), atomically: true, encoding: .utf8)
                r(true, nil)
            } catch { r(nil, error.localizedDescription) }
        case "open":
            r(true, nil)
            inject(u)
            web.reload()
        case "remove":
            guard let id = okID(b["id"]), id != first else { return r(nil, "bad training") }
            if !fm.fileExists(atPath: home(id).path) { return r(true, nil) }
            do {
                try fm.trashItem(at: home(id), resultingItemURL: nil)
                r(true, nil)
            } catch { r(nil, error.localizedDescription) }
        case "export":
            let p = NSSavePanel()
            p.nameFieldStringValue = b["name"] as? String ?? "notes.txt"
            p.beginSheetModal(for: win) { x in
                guard x == .OK, let u = p.url else { return r(false, nil) }
                do {
                    try (b["text"] as? String ?? "").write(to: u, atomically: true, encoding: .utf8)
                    r(true, nil)
                } catch { r(nil, error.localizedDescription) }
            }
        case "copy":
            #if SELFTEST
                let c = NSPasteboard(name: .init("message-notes-test"))
            #else
                let c = NSPasteboard.general
            #endif
            let html = "<meta charset=\"utf-8\">" + (b["html"] as? String ?? "")
            c.clearContents()
            c.setString(html, forType: .html) && c.setString(b["text"] as? String ?? "", forType: .string)
                ? r(true, nil) : r(nil, "clipboard")
            #if SELFTEST
                print("CLIP", c.string(forType: .string) ?? "nil")
            #endif
        case "print":
            r(true, nil)
            printOp(NSPrintInfo()).runModal(for: win, delegate: nil, didRun: nil, contextInfo: nil)
        default: r(nil, "unknown")
        }
    }
    /// Lines up the red, yellow and green buttons with the top bar.
    func placeButtons() {
        guard !win.styleMask.contains(.fullScreen), let c = win.standardWindowButton(.closeButton),
            let holder = c.superview?.superview
        else { return }
        let h: CGFloat = 48
        holder.frame = NSRect(x: 0, y: win.frame.height - h, width: win.frame.width, height: h)
        for (i, k) in [NSWindow.ButtonType.closeButton, .miniaturizeButton, .zoomButton].enumerated() {
            if let b = win.standardWindowButton(k) {
                b.setFrameOrigin(NSPoint(x: 18 + CGFloat(i) * 20, y: (h - b.frame.height) / 2))
            }
        }
    }
    func windowDidResize(_ n: Notification) { placeButtons() }
    func windowDidBecomeKey(_ n: Notification) { placeButtons() }
    func windowDidResignKey(_ n: Notification) { placeButtons() }
    func windowDidEnterFullScreen(_ n: Notification) { full(true) }
    func windowDidExitFullScreen(_ n: Notification) {
        full(false)
        placeButtons()
    }
    func full(_ on: Bool) { web.evaluateJavaScript("document.documentElement.classList.toggle('full', \(on))") }
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
        full(win.styleMask.contains(.fullScreen))
        placeButtons()
    }
    func printOp(_ i: NSPrintInfo) -> NSPrintOperation {
        i.topMargin = 45
        i.bottomMargin = 45
        i.leftMargin = 45
        i.rightMargin = 45
        i.isVerticallyCentered = false
        let o = web.printOperation(with: i)
        o.view?.frame = web.bounds
        return o
    }
    func webView(
        _ w: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo,
        completionHandler h: @escaping ([URL]?) -> Void
    ) {
        let o = NSOpenPanel()
        o.beginSheetModal(for: win) { h($0 == .OK ? o.urls : nil) }
    }
    func webView(
        _ w: WKWebView, decidePolicyFor a: WKNavigationAction,
        decisionHandler h: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        if let u = a.request.url, u.scheme == "https", u.host == bibleHost, a.navigationType == .linkActivated {
            openBible(u)
        }
        h(a.request.url?.isFileURL == true ? .allow : .cancel)
    }
    /// Opens the default browser, or the Holy Bible Recovery Version app where it is installed and claims these links.
    func openBible(_ u: URL) {
        #if SELFTEST
            print("OPEN", u.absoluteString)
        #else
            NSWorkspace.shared.open(u)
        #endif
    }

    // The menu bar. The page sends its own items with the shortcuts now in use; the usual Mac items are added around them.
    var specs: [[String: Any]] = []
    @objc func pageItem(_ i: NSMenuItem) {
        if let a = i.representedObject as? String { web.evaluateJavaScript("runMenu('\(a)')") }
    }
    func buildMenus() {
        let bar = NSMenu()
        func menu(_ t: String) -> NSMenu {
            let top = NSMenuItem()
            let m = NSMenu(title: t)
            top.submenu = m
            bar.addItem(top)
            return m
        }
        func mac(_ m: NSMenu, _ t: String, _ s: Selector?, _ k: String = "", _ f: NSEvent.ModifierFlags = .command) {
            let i = NSMenuItem(title: t, action: s, keyEquivalent: k)
            i.keyEquivalentModifierMask = f
            m.addItem(i)
        }
        func page(_ m: NSMenu, _ t: String) {
            for x in (specs.first { $0["t"] as? String == t }?["items"] as? [[String: Any]]) ?? [] {
                guard let n = x["n"] as? String, let a = x["a"] as? String, a.allSatisfy({ $0.isLetter || $0.isNumber })
                else {
                    m.addItem(.separator())
                    continue
                }
                let i = NSMenuItem(
                    title: n, action: x["off"] as? Bool == true ? nil : #selector(pageItem(_:)), keyEquivalent: "")
                i.target = self
                i.representedObject = a
                i.state = x["on"] as? Bool == true ? .on : .off
                if let k = x["k"] as? String, !k.isEmpty { setKey(i, k) }
                m.addItem(i)
            }
        }
        let own = "Message Notes"
        let a = menu(own)
        mac(a, "About \(own)", #selector(NSApplication.orderFrontStandardAboutPanel(_:)))
        a.addItem(.separator())
        page(a, own)
        a.addItem(.separator())
        mac(a, "Hide \(own)", #selector(NSApplication.hide(_:)), "h")
        mac(a, "Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option])
        mac(a, "Show All", #selector(NSApplication.unhideAllApplications(_:)))
        a.addItem(.separator())
        mac(a, "Quit \(own)", #selector(NSApplication.terminate(_:)), "q")
        let f = menu("File")
        page(f, "File")
        mac(f, "Show Notes Files in Finder", #selector(App.showFiles))
        f.addItem(.separator())
        mac(f, "Close", #selector(NSWindow.performClose(_:)), "w")
        let e = menu("Edit")
        mac(e, "Undo", #selector(Web.undo(_:)), "z")
        mac(e, "Redo", #selector(Web.redo(_:)), "z", [.command, .shift])
        e.addItem(.separator())
        mac(e, "Cut", #selector(NSText.cut(_:)), "x")
        mac(e, "Copy", #selector(NSText.copy(_:)), "c")
        mac(e, "Paste", #selector(NSText.paste(_:)), "v")
        mac(e, "Select All", #selector(NSText.selectAll(_:)), "a")
        e.addItem(.separator())
        page(e, "Edit")
        for t in ["Insert", "Format", "View", "Go"] where !specs.isEmpty {
            let m = menu(t)
            page(m, t)
            if t == "View" {
                m.addItem(.separator())
                mac(
                    m, "Enter or Leave Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f",
                    [.command, .control])
            }
        }
        let w = menu("Window")
        mac(w, "Minimize", #selector(NSWindow.performMiniaturize(_:)), "m")
        mac(w, "Zoom", #selector(NSWindow.performZoom(_:)))
        let h = menu("Help")
        page(h, "Help")
        NSApp.windowsMenu = w
        NSApp.helpMenu = h
        NSApp.mainMenu = bar
    }
    func setKey(_ i: NSMenuItem, _ combo: String) {
        var p = combo.components(separatedBy: "+")
        var f: NSEvent.ModifierFlags = []
        if combo.hasSuffix("++") { p = Array(p.dropLast(2)) + ["+"] }
        let k = p.removeLast()
        for m in p { f.insert(["cmd": .command, "ctrl": .control, "alt": .option, "shift": .shift][m] ?? []) }
        let named = [
            "enter": "\r", "arrowup": "\u{F700}", "arrowdown": "\u{F701}", "arrowleft": "\u{F702}",
            "arrowright": "\u{F703}", "space": " ", "backspace": "\u{8}",
        ]
        guard let c = named[k] ?? (k.count == 1 ? k : nil), f.contains(.command) || f.contains(.control) else { return }
        i.keyEquivalent = c
        i.keyEquivalentModifierMask = f
    }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { NSApp.terminate(nil) }

    func applicationShouldTerminate(_ s: NSApplication) -> NSApplication.TerminateReply {
        web.callAsyncJavaScript("return await window.flushNotes()", arguments: [:], in: nil, in: .page) { r in
            if case .success(let v) = r, v as? Bool == false {
                let a = NSAlert()
                a.messageText = "Your latest notes are not saved"
                a.informativeText = "Go back and use Back up notes in the menu, or quit and lose the latest changes."
                a.addButton(withTitle: "Go Back")
                a.addButton(withTitle: "Quit Anyway")
                return s.reply(toApplicationShouldTerminate: a.runModal() == .alertSecondButtonReturn)
            }
            s.reply(toApplicationShouldTerminate: true)
        }
        return .terminateLater
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { true }
    @objc func printNotes() { web.evaluateJavaScript("printView()") }
    @objc func showFiles() { NSWorkspace.shared.open(dir) }
}

let app = NSApplication.shared
let del = App()
app.delegate = del
#if SELFTEST
    app.setActivationPolicy(.accessory)
#else
    app.setActivationPolicy(.regular)
#endif
del.buildMenus()

#if SELFTEST
    // Test build only: real key presses and clicks. The clipboard is put back afterwards.
    let clip = (NSPasteboard.general.pasteboardItems ?? []).map { i in
        i.types.compactMap { t in i.data(forType: t).map { (t, $0) } }
    }
    let clipCount = NSPasteboard.general.changeCount
    let before = NSWorkspace.shared.frontmostApplication
    if env["TEST_FRONT"] != nil {
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) {
            del.win.makeKeyAndOrderFront(nil)
            NSApp.activate(ignoringOtherApps: true)
        }
    }
    func quit() {
        if env["TEST_FRONT"] != nil { before?.activate() }
        guard env["TEST_KEYS"]?.isEmpty == false else { return app.terminate(nil) }  // the clipboard wasn't touched
        let g = NSPasteboard.general
        if g.changeCount == clipCount { return app.terminate(nil) }
        g.clearContents()
        g.writeObjects(
            clip.map { l in
                let i = NSPasteboardItem()
                for (t, d) in l { i.setData(d, forType: t) }
                return i
            })
        app.terminate(nil)
    }
    let codes: [String: UInt16] = [
        "\r": 36, " ": 49, "\t": 48, "\u{1b}": 53, "\u{7f}": 51, "0": 29, "1": 18, "2": 19, "3": 20, "4": 21, "a": 0,
        "b": 11, "c": 8, "d": 2, "e": 14, "g": 5, "j": 38, "k": 40, "u": 32, "v": 9, "x": 7, "y": 16, "z": 6, "'": 39,
        "-": 27, ";": 41, "\\": 42, "\u{F700}": 126, "\u{F701}": 125, "\u{F702}": 123, "\u{F703}": 124,
    ]
    func send(_ t: NSEvent.EventType, _ x: Double, _ y: Double) {  // page coordinates, from the top left
        let p = NSPoint(x: x, y: del.web.bounds.height - y)
        app.sendEvent(
            NSEvent.mouseEvent(
                with: t, location: p, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
                windowNumber: del.win.windowNumber, context: nil, eventNumber: 0, clickCount: 1,
                pressure: t == .leftMouseUp ? 0 : 1)!)
    }
    for (n, k) in (env["TEST_KEYS"] ?? "").split(separator: ",").enumerated() {
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5 + Double(n) * 0.2) {
            var c = String(k)
            var f: NSEvent.ModifierFlags = []
            if c.hasPrefix("menu:") {  // menu:Cut runs that Edit menu item on the page
                let i = app.mainMenu!.items.compactMap {
                    $0.submenu?.items.first { $0.title.hasPrefix(String(c.dropFirst(5))) }
                }.first!
                guard let act = i.action else {
                    print(i.title, "off")
                    return
                }
                if i.target != nil {
                    print(i.title, "sent:", app.sendAction(act, to: i.target, from: i))
                    return
                }
                print(i.title, "enabled:", del.web.validateUserInterfaceItem(i))
                _ = del.win.firstResponder?.tryToPerform(act, with: i)
                return
            }
            if c.hasPrefix("click:") || c.hasPrefix("drag:") {  // click:SELECTOR or drag:SELECTOR:DX
                let a = c.components(separatedBy: ":")
                let dx = a.count > 2 ? Double(a[2])! : 0
                del.web.evaluateJavaScript(
                    "(()=>{const r=document.querySelector(`\(a[1])`).getBoundingClientRect();return [r.left+r.width/2,Math.max(r.top,60)+Math.min(r.height/2,200)]})()"
                ) { v, e in
                    guard let v = v as? [Double] else {
                        print("no target", a[1])
                        return
                    }
                    send(.leftMouseDown, v[0], v[1])
                    if dx != 0 { for i in 1...5 { send(.leftMouseDragged, v[0] + dx * Double(i) / 5, v[1]) } }
                    send(.leftMouseUp, v[0] + dx, v[1])
                }
                return
            }
            if c == "why" {  // where a Command-Z goes
                let i = app.mainMenu!.items.compactMap { $0.submenu?.items.first { $0.title.hasPrefix("Undo") } }.first!
                i.menu?.update()
                print(
                    "key window:", app.keyWindow != nil, "active:", app.isActive, "enabled:", i.isEnabled, "target:",
                    app.target(forAction: #selector(Web.undo(_:))).map { String(describing: type(of: $0)) } ?? "none",
                    "first responder:", del.win.firstResponder.map { String(describing: type(of: $0)) } ?? "none",
                    "canUndo:", del.web.undoManager?.canUndo ?? false)
                return
            }
            for (n, m) in [
                ("cmd+", NSEvent.ModifierFlags.command), ("ctrl+", .control), ("alt+", .option), ("shift+", .shift),
            ] where c.hasPrefix(n) {
                f.insert(m)
                c = String(c.dropFirst(n.count))
            }
            c =
                [
                    "RET": "\r", "SP": " ", "TAB": "\t", "ESC": "\u{1b}", "DEL": "\u{7f}", "UP": "\u{F700}",
                    "DOWN": "\u{F701}", "LEFT": "\u{F702}", "RIGHT": "\u{F703}",
                ][c] ?? c
            if let u = c.unicodeScalars.first, u.value >= 0xF700 { f.formUnion([.function, .numericPad]) }
            for t in [NSEvent.EventType.keyDown, .keyUp] {
                app.postEvent(
                    NSEvent.keyEvent(
                        with: t, location: .zero, modifierFlags: f, timestamp: ProcessInfo.processInfo.systemUptime,
                        windowNumber: del.win.windowNumber, context: nil, characters: c, charactersIgnoringModifiers: c,
                        isARepeat: false, keyCode: codes[c] ?? 50)!, atStart: false)
            }
        }
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + (Double(env["TEST_WAIT"] ?? "2")!)) {
        del.web.callAsyncJavaScript(env["TEST_JS"] ?? "return 1", arguments: [:], in: nil, in: .page) { r in
            print(r)
            del.web.takeSnapshot(with: nil) { i, _ in
                if let t = i?.tiffRepresentation,
                    let p = NSBitmapImageRep(data: t)?.representation(using: .png, properties: [:])
                {
                    try? p.write(to: URL(fileURLWithPath: env["TEST_PNG"]!))
                }
                if let f = env["TEST_FRAME"], let v = del.win.contentView?.superview,
                    let b = v.bitmapImageRepForCachingDisplay(in: v.bounds)
                {
                    v.cacheDisplay(in: v.bounds, to: b)
                    try? b.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: f))
                }
                if let f = env["TEST_PDF"] {
                    let i = NSPrintInfo(dictionary: [
                        .jobDisposition: NSPrintInfo.JobDisposition.save, .jobSavingURL: URL(fileURLWithPath: f),
                    ])
                    let o = del.printOp(i)
                    o.showsPrintPanel = false
                    o.showsProgressPanel = false
                    o.runModal(for: del.win, delegate: nil, didRun: nil, contextInfo: nil)
                    DispatchQueue.main.asyncAfter(deadline: .now() + 6) { quit() }
                } else {
                    quit()
                }
            }
        }
    }
#endif
app.run()
