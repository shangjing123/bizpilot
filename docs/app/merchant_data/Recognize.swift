// 在本机内存中识别仿真海报的文字，不创建图片文件。
import Foundation
import Vision
import ImageIO

let data = FileHandle.standardInput.readDataToEndOfFile()
guard data.count <= 6 * 1024 * 1024,
      let source = CGImageSourceCreateWithData(data as CFData, nil),
      let img = CGImageSourceCreateThumbnailAtIndex(source, 0, [
        kCGImageSourceCreateThumbnailFromImageAlways: true,
        kCGImageSourceCreateThumbnailWithTransform: true,
        kCGImageSourceThumbnailMaxPixelSize: 2400
      ] as CFDictionary) else { exit(2) }
let job = VNRecognizeTextRequest()
job.recognitionLevel = .accurate
job.recognitionLanguages = ["zh-Hans", "en-US"]
job.usesLanguageCorrection = true
do {
    try VNImageRequestHandler(cgImage: img, options: [:]).perform([job])
    let content = (job.results ?? []).compactMap { $0.topCandidates(1).first?.string }
    print(content.joined(separator: "\n"))
} catch { exit(3) }
