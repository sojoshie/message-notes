import AVFoundation
import Speech

/// Speaking practice: records your voice in the training's own folder, and writes down the words with the speech
/// recognition built into macOS. It only runs on this Mac: where that isn't possible, there are no words, only a recording.
final class Talk: NSObject {
    var send: ([String: Any]) -> Void = { _ in }  // to the page
    private let engine = AVAudioEngine()
    private var file: AVAudioFile?
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var recognizer: SFSpeechRecognizer?
    private var player: AVAudioPlayer?
    private var hints: [String] = []
    private var on = false
    private var kept = ""  // finished stretches
    private var last = ""  // the stretch being spoken
    private var finished: (() -> Void)?

    private func url(_ training: String, _ id: String) -> URL {
        home(training).appendingPathComponent("Recordings").appendingPathComponent(id + ".m4a")
    }
    var text: String { (kept + last).trimmingCharacters(in: .whitespaces) }

    func start(
        _ training: String, _ id: String, _ words: [String], _ reply: @escaping ([String: Any]?, String?) -> Void
    ) {
        hints = words
        kept = ""
        last = ""
        #if SELFTEST
            // no microphone in tests: the words come from the test itself
            if let t = env["TEST_TALK"] {
                on = true
                last = t
                reply(["rec": false, "words": true], nil)
                return send(["text": t, "level": 0.5])
            }
            return reply(["rec": false, "words": false, "why": "No microphone in tests."], nil)
        #else
            AVCaptureDevice.requestAccess(for: .audio) { ok in
                DispatchQueue.main.async {
                    guard ok else {
                        return reply(
                            nil,
                            "The microphone is off for Message Notes. Turn it on in System Settings > Privacy & Security > Microphone."
                        )
                    }
                    SFSpeechRecognizer.requestAuthorization { s in
                        DispatchQueue.main.async { self.begin(self.url(training, id), s == .authorized, reply) }
                    }
                }
            }
        #endif
    }

    private func begin(_ u: URL, _ allowed: Bool, _ reply: ([String: Any]?, String?) -> Void) {
        let node = engine.inputNode
        let format = node.outputFormat(forBus: 0)
        guard format.sampleRate > 0, format.channelCount > 0,
            let mono = AVAudioFormat(
                commonFormat: .pcmFormatFloat32, sampleRate: format.sampleRate, channels: 1, interleaved: false)
        else { return reply(nil, "No microphone was found.") }
        try? fm.createDirectory(at: u.deletingLastPathComponent(), withIntermediateDirectories: true)
        file = try? AVAudioFile(
            forWriting: u,
            settings: [
                AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: format.sampleRate, AVNumberOfChannelsKey: 1,
                AVEncoderBitRateKey: min(48000, Int(format.sampleRate * 1.5)),
            ], commonFormat: .pcmFormatFloat32, interleaved: false)

        var why = ""
        recognizer = SFSpeechRecognizer(locale: Locale(identifier: "en-US"))
        if !allowed {
            why =
                "To see your words, turn on Message Notes in System Settings > Privacy & Security > Speech Recognition."
            recognizer = nil
        } else if recognizer?.supportsOnDeviceRecognition != true {
            why = "This Mac can’t write down speech without the internet, so only your voice is recorded."
            recognizer = nil
        }
        node.removeTap(onBus: 0)
        node.installTap(onBus: 0, bufferSize: 4096, format: format) { [weak self] b, _ in
            guard let self, let from = b.floatChannelData,
                let m = AVAudioPCMBuffer(pcmFormat: mono, frameCapacity: b.frameLength), let to = m.floatChannelData
            else { return }
            m.frameLength = b.frameLength
            var sum: Float = 0
            for i in 0..<Int(b.frameLength) {
                let x = from[0][i * b.stride]
                to[0][i] = x
                sum += x * x
            }
            try? self.file?.write(from: m)
            self.request?.append(m)
            let db = 10 * log10(max(sum / Float(max(b.frameLength, 1)), 1e-9))  // about -60 (silent) to -15 (loud)
            let level = Double(min(1, max(0, (db + 60) / 45)))
            DispatchQueue.main.async { if self.on { self.send(["level": level]) } }
        }
        engine.prepare()
        do { try engine.start() } catch {
            node.removeTap(onBus: 0)
            file = nil
            return reply(nil, "The microphone could not be started.")
        }
        on = true
        if recognizer != nil { listen() }
        reply(["rec": file != nil, "words": recognizer != nil, "why": why], nil)
    }

    private func listen() {
        let q = SFSpeechAudioBufferRecognitionRequest()
        q.requiresOnDeviceRecognition = true
        q.shouldReportPartialResults = true
        q.addsPunctuation = true
        q.taskHint = .dictation
        q.contextualStrings = hints
        request = q
        task = recognizer?.recognitionTask(with: q) { [weak self] r, e in
            guard let self, self.request === q else { return }
            if let r {
                let s = r.bestTranscription.formattedString
                // after a silence the Mac may start again from nothing: keep what came before
                if s.count + 12 < self.last.count, !self.last.hasPrefix(String(s.prefix(8))) { self.keep() }
                self.last = s
                self.send(["text": self.text])
            }
            guard r?.isFinal == true || e != nil else { return }
            self.keep()
            if !self.on {
                self.finished?()
            } else if let e = e as NSError?, [201, 1101].contains(e.code) {
                self.send([
                    "why":
                        "To see your words, turn on Dictation in System Settings > Keyboard. Your voice is still recorded."
                ])
            } else {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { if self.on { self.listen() } }
            }
        }
    }
    private func keep() {
        if !last.isEmpty { kept += last + " " }
        last = ""
    }

    func stop(_ reply: @escaping ([String: Any]) -> Void) {
        guard on else { return reply(["text": text]) }
        halt()
        guard task != nil, task?.state != .completed else { return reply(["text": text]) }
        var done = false
        let end = { [weak self] in
            guard !done, let self else { return }
            done = true
            self.finished = nil
            self.request = nil
            self.task?.cancel()
            self.task = nil
            reply(["text": self.text])
        }
        finished = end
        request?.endAudio()
        DispatchQueue.main.asyncAfter(deadline: .now() + 3, execute: end)
    }
    private func halt() {
        on = false
        if engine.isRunning {
            engine.stop()
            engine.inputNode.removeTap(onBus: 0)
        }
        file = nil  // closes the recording
    }
    func cancel(_ training: String, _ id: String) {
        halt()
        request = nil
        task?.cancel()
        task = nil
        try? fm.removeItem(at: url(training, id))  // made a moment ago, and you chose not to keep it
    }
    func play(_ training: String, _ id: String) -> Double? {
        player = try? AVAudioPlayer(contentsOf: url(training, id))
        return player?.play() == true ? player?.duration : nil
    }
    func hush() { player?.stop() }
    func remove(_ training: String, _ id: String) {
        hush()
        try? fm.trashItem(at: url(training, id), resultingItemURL: nil)
    }
}
