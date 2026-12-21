// 批量使用 macOS 随系统提供的中文句向量，不调用云端模型。
import Foundation
import NaturalLanguage

guard let model = NLEmbedding.sentenceEmbedding(for: .simplifiedChinese) else {exit(2)}
let data = FileHandle.standardInput.readDataToEndOfFile()
let lines = try JSONDecoder().decode([String].self, from: data)
let vectors = lines.map { model.vector(for: $0) ?? [] }
let packet = try JSONEncoder().encode(vectors)
FileHandle.standardOutput.write(packet)
