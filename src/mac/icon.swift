import Cocoa

let out = CommandLine.arguments[1]
for s in [16, 32, 128, 256, 512] {
    for k in [1, 2] {
        let n = s * k
        let r = NSBitmapImageRep(
            bitmapDataPlanes: nil, pixelsWide: n, pixelsHigh: n, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true,
            isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: r)
        let u = CGFloat(n) / 100
        func box(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, _ rad: CGFloat, _ c: NSColor) {
            c.setFill()
            NSBezierPath(
                roundedRect: NSRect(x: x * u, y: y * u, width: w * u, height: h * u), xRadius: rad * u, yRadius: rad * u
            ).fill()
        }
        box(10, 10, 80, 80, 18, NSColor(red: 0.11, green: 0.24, blue: 0.65, alpha: 1))
        let w = NSColor.white
        box(22, 66, 30, 6, 2, w)
        box(29, 51, 23, 6, 2, w)
        box(29, 36, 23, 6, 2, w)
        box(57, 47, 22, 27, 3, NSColor(red: 1, green: 0.85, blue: 0.25, alpha: 1))
        box(57, 32, 22, 10, 3, w.withAlphaComponent(0.35))
        NSGraphicsContext.restoreGraphicsState()
        try! r.representation(using: .png, properties: [:])!.write(
            to: URL(fileURLWithPath: "\(out)/icon_\(s)x\(s)\(k == 2 ? "@2x" : "").png"))
    }
}
