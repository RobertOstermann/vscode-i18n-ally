import fs from "fs";
import iconv from "iconv-lite";
import path, { normalize } from "path";

import { Config } from "@/core/config";

interface FileEncoding {
  encoding: string;
  bom: boolean;
}

interface DecodeData {
  encoding: string;
  bom: boolean;
  content: string;
}

const defaultEncoding = "utf-8";
const encodingMapping: Record<string, string> = {
  ascii: defaultEncoding,
  "windows-1252": defaultEncoding,
};

/** Use forward slashes in a path, also on Windows. */
export function slash(filepath: string) {
  return filepath.replace(/\\/g, "/");
}

export class File {
  private static _fileEncoding: Record<string, FileEncoding> = {};

  private static setFileEncoding(filepath: string, encoding: FileEncoding) {
    filepath = normalize(filepath);
    this._fileEncoding[filepath] = encoding;
  }

  private static getFileEncoding(filepath: string): FileEncoding {
    filepath = normalize(filepath);
    const info: FileEncoding = this._fileEncoding[filepath] || {
      encoding: "",
      bom: false,
    };

    if (!info.encoding && Config.encoding !== "auto")
      info.encoding = Config.encoding;

    if (!info.encoding) info.encoding = defaultEncoding;

    return info;
  }

  static async read(
    filepath: string,
    encodingConfig: string = Config.encoding,
  ): Promise<string> {
    const raw = await fs.promises.readFile(filepath);
    const { encoding, bom, content } = File.decode(raw, encodingConfig);
    this.setFileEncoding(filepath, { encoding, bom });
    return content;
  }

  static readSync(
    filepath: string,
    encodingConfig: string = Config.encoding,
  ): string {
    const raw = fs.readFileSync(filepath);
    const { encoding, bom, content } = File.decode(raw, encodingConfig);
    this.setFileEncoding(filepath, { encoding, bom });
    return content;
  }

  static async write(filepath: string, data: any, opts?: FileEncoding) {
    const { encoding, bom } = opts || this.getFileEncoding(filepath);
    await fs.promises.mkdir(path.dirname(filepath), { recursive: true });
    const buffer = Buffer.from(File.encode(data, encoding, bom));
    await fs.promises.writeFile(filepath, buffer);
  }

  static decode(buffer: Buffer, encoding?: string): DecodeData {
    if (!encoding) encoding = defaultEncoding;

    encoding = encodingMapping[encoding] ?? encoding;

    const content = iconv.decode(buffer, encoding);
    // the decoder strips the byte order mark, remember it for writing
    const bom = buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf;

    return {
      encoding,
      content,
      bom,
    };
  }

  static encode(string: string, encoding: string, addBOM = true) {
    return iconv.encode(string, encoding, { addBOM });
  }
}
