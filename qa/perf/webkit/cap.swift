// Records one app window with ScreenCaptureKit, even with other windows over it: a JPEG per new frame, named by ms since the start (frames that did not change are skipped). Built and run by run.sh.  cap <pid> <seconds> <out dir>
import Foundation
import ScreenCaptureKit
import CoreImage
import CoreMedia

let a = CommandLine.arguments
let pid = Int32(a[1])!, secs = Double(a[2])!, out = a[3]
final class Out: NSObject, SCStreamOutput {
  var n = 0
  let ctx = CIContext()
  let t0 = CACurrentMediaTime()
  func stream(_ s: SCStream, didOutputSampleBuffer sb: CMSampleBuffer, of type: SCStreamOutputType) {
    guard type == .screen, let ib = sb.imageBuffer else { return }
    if let att = CMSampleBufferGetSampleAttachmentsArray(sb, createIfNecessary: false) as? [[SCStreamFrameInfo: Any]],
       let raw = att.first?[.status] as? Int, let st = SCFrameStatus(rawValue: raw), st != .complete { return }
    let ms = Int((CACurrentMediaTime() - t0) * 1000)
    let url = URL(fileURLWithPath: String(format: "%@/%05d.jpg", out, ms))
    try? ctx.writeJPEGRepresentation(of: CIImage(cvImageBuffer: ib), to: url, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!, options: [:])
    n += 1
  }
}
let o = Out()
Task {
  do {
    let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: false)
    guard let w = content.windows.filter({ $0.owningApplication?.processID == pid && $0.frame.width > 300 && $0.frame.height > 300 }).max(by: { $0.frame.width * $0.frame.height < $1.frame.width * $1.frame.height }) else { print("no window"); exit(1) }
    let cfg = SCStreamConfiguration()
    cfg.width = Int(w.frame.width); cfg.height = Int(w.frame.height)
    cfg.minimumFrameInterval = CMTime(value: 1, timescale: 60)
    cfg.showsCursor = false
    cfg.queueDepth = 8
    let s = SCStream(filter: SCContentFilter(desktopIndependentWindow: w), configuration: cfg, delegate: nil)
    try s.addStreamOutput(o, type: .screen, sampleHandlerQueue: DispatchQueue(label: "cap"))
    try await s.startCapture()
    print("capturing", Int(w.frame.width), Int(w.frame.height)); fflush(stdout)
    try await Task.sleep(nanoseconds: UInt64(secs * 1_000_000_000))
    try await s.stopCapture()
    print("frames", o.n); exit(0)
  } catch { print("error", error); exit(2) }
}
RunLoop.main.run()
