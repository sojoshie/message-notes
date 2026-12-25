// Test only: runs the real Scriptable script against a stand-in for Scriptable, in an iPhone-sized window.
import Cocoa
import JavaScriptCore
import WebKit

setbuf(stdout, nil)
let env = ProcessInfo.processInfo.environment
let fm = FileManager.default
let app = NSApplication.shared
app.setActivationPolicy(.accessory)
final class Nav: NSObject, WKNavigationDelegate {
    var done: (() -> Void)?
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
        let d = done
        done = nil
        d?()
    }
}
final class W: NSWindow {
    override var canBecomeKey: Bool { true }
    override var isKeyWindow: Bool { true }
}
let size = NSRect(x: 0, y: 0, width: 390, height: 780)
let off = env["OFFSCREEN"] != nil
let web = WKWebView(frame: off ? .zero : size)
let nav = Nav()
web.navigationDelegate = nav
let win = W(contentRect: size, styleMask: [.titled], backing: .buffered, defer: false)
if !off { win.contentView = web }
win.orderBack(nil)
win.makeKey()
win.makeFirstResponder(web)
let js = JSContext()!
js.exceptionHandler = { _, e in
    print("SCRIPT ERROR", e!.toString()!, e!.objectForKeyedSubscript("line")?.toString() ?? "")
}
var dismiss: JSValue?
func def(_ n: String, _ f: Any) { js.setObject(f, forKeyedSubscript: n as NSString) }
let ex: @convention(block) (String) -> Bool = { fm.fileExists(atPath: $0) }
def("_ex", ex)
let rd: @convention(block) (String) -> Any = { (try? String(contentsOfFile: $0, encoding: .utf8)) ?? NSNull() }
def("_rd", rd)
let wr: @convention(block) (String, String) -> Bool = { p, s in
    (try? s.write(toFile: p, atomically: true, encoding: .utf8)) != nil
}
def("_wr", wr)
let mk: @convention(block) (String) -> Void = { try? fm.createDirectory(atPath: $0, withIntermediateDirectories: true) }
def("_mk", mk)
let ls: @convention(block) (String) -> [String] = { (try? fm.contentsOfDirectory(atPath: $0)) ?? [] }
def("_ls", ls)
let tm: @convention(block) (Double, JSValue) -> Void = { ms, cb in
    DispatchQueue.main.asyncAfter(deadline: .now() + ms / 1000) { cb.call(withArguments: []) }
}
def("_timer", tm)
let say: @convention(block) (String) -> Void = { print($0) }
def("_say", say)
let ld: @convention(block) (String, JSValue) -> Void = { h, cb in
    nav.done = { cb.call(withArguments: []) }
    web.loadHTMLString(h, baseURL: nil)
}
def("_load", ld)
let pr: @convention(block) (JSValue) -> Void = { cb in
    dismiss = cb
    if off {
        web.evaluateJavaScript(
            "JSON.stringify([innerWidth,innerHeight,visualViewport.height,document.hidden,document.body.style.height])"
        ) { v, _ in print("before showing", v ?? "nil") }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) {
            if env["OFFSCREEN"] == "2" {
                web.evaluateJavaScript("visualViewport.dispatchEvent(new Event('resize'))") { _, _ in
                    web.setFrameSize(size.size)
                    win.contentView = web
                    win.makeFirstResponder(web)
                }
            } else {
                web.setFrameSize(size.size)
                win.contentView = web
                win.makeFirstResponder(web)
            }
        }
    }
}
def("_present", pr)
var closed = false
let ev: @convention(block) (String, Bool, JSValue, JSValue) -> Void = { s, cb, ok, no in
    if closed && env["FROZEN"] != nil { return }  // iOS can stop a page the moment it is closed: it never answers
    if cb {
        web.callAsyncJavaScript("return await new Promise(completion => { \(s) })", arguments: [:], in: nil, in: .page)
        { r in
            switch r {
            case .success(let v): ok.call(withArguments: [v])
            case .failure(let e): no.call(withArguments: [e.localizedDescription])
            }
        }
    } else {
        web.evaluateJavaScript(s) { v, e in
            if let e {
                no.call(withArguments: [e.localizedDescription])
            } else {
                ok.call(withArguments: [v ?? NSNull()])
            }
        }
    }
}
def("_eval", ev)
let roots = [env["PHONE_LOCAL"]!, env["PHONE_CLOUD"]!].map { "\"\($0)\"" }
js.evaluateScript(
    """
    const FM = root => ({ documentsDirectory: () => root, joinPath: (a, b) => a + '/' + b, fileExists: _ex, readString: p => { const s = _rd(p); if (s == null) throw Error('cannot read'); return s; }, writeString: (p, s) => { if (!_wr(p, s)) throw Error('cannot write ' + p); }, createDirectory: p => _mk(p), listContents: _ls, downloadFileFromiCloud: async p => { if (!_ex(p)) throw Error('no such file'); } });
    const FileManager = { local: () => FM(\(roots[0])), iCloud: () => { if (\(env["OFFLINE"] == nil ? "false" : "true")) throw Error('off'); return FM(\(roots[1])); } };
    const timers = new Set(), Timer = { schedule: (ms, r, cb) => { const t = { invalidate: () => timers.delete(t) }; timers.add(t); _timer(ms, () => timers.delete(t) && cb()); return t; } }, UUID = { string: () => 'AB12CD34-0000' }, Script = { complete: () => _say('script finished, timers left: ' + timers.size + ', questions left: ' + asking) }, Safari = { open: u => _say('OPEN ' + u) }, Pasteboard = { copyString: s => _say('COPY ' + s.slice(0, 40)) };
    let asking = 0;
    const config = { runsInWidget: \(env["WIDGET"] == nil ? "false" : "true") }, Font = { boldSystemFont: n => n, systemFont: n => n }, URLScheme = { forRunningScript: () => 'scriptable:///run/x' }; Script.setWidget = w => _say('WIDGET ' + w.t.join(' / ') + ' -> ' + w.url); class ListWidget { constructor() { this.t = []; } addText(t) { this.t.push(t); return {}; } }
    class Alert { addAction() {} async presentAlert() { _say('ALERT ' + this.message); } }
    class WebView { loadHTML(h) { return new Promise(r => _load(h, r)); } evaluateJavaScript(s, cb) { asking++; return new Promise((ok, no) => _eval(s, !!cb, ok, no)).finally(() => asking--); } present() { return new Promise(r => _present(r)); } }
    """)
let script = try! String(contentsOfFile: env["SCRIPT"]!, encoding: .utf8)
js.evaluateScript("(async () => { \(script)\n })().catch(e => _say('FAILED ' + e))")
DispatchQueue.main.asyncAfter(deadline: .now() + Double(env["TEST_WAIT"] ?? "1.5")!) {
    web.callAsyncJavaScript(
        "const w=t=>new Promise(r=>setTimeout(r,t));" + env["TEST_JS"]!, arguments: [:], in: nil, in: .page
    ) { r in
        print(r)
        web.takeSnapshot(with: nil) { i, _ in
            if let t = i?.tiffRepresentation,
                let p = NSBitmapImageRep(data: t)?.representation(using: .png, properties: [:])
            {
                try? p.write(to: URL(fileURLWithPath: env["TEST_PNG"]!))
            }
            closed = true
            dismiss?.call(withArguments: [])
            DispatchQueue.main.asyncAfter(deadline: .now() + Double(env["AFTER"] ?? "1.2")!) { exit(0) }
        }
    }
}
DispatchQueue.main.asyncAfter(deadline: .now() + 40) {
    print("TIMED OUT")
    exit(1)
}
app.run()
