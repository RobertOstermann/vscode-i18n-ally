import axios from "axios";
import crypto from "crypto";
import qs from "qs";

import { Config } from "@/core/config";

import type { TranslateOptions, TranslateResult } from "./base";
import { TranslateEngine } from "./base";

interface BaiduSignOptions {
  appid: string | null | undefined;
  salt: string;
  secret: string | null | undefined;
  query: string;
}

export class BaiduTranslate extends TranslateEngine {
  apiLink = "https://fanyi.baidu.com";
  apiRoot = "https://fanyi-api.baidu.com";

  async translate(options: TranslateOptions) {
    let { from = "auto", to = "auto" } = options;

    from = this.convertToSupportedLocalesForGoogleCloud(from);
    to = this.convertToSupportedLocalesForGoogleCloud(to);

    const appid = Config.baiduAppid;
    const secret = Config.baiduApiSecret;
    const salt = Date.now().toString();
    const sign = this.getSign({ appid, secret, query: options.text, salt });

    const form = {
      q: options.text,
      appid,
      salt,
      from,
      to,
      sign,
    };

    const { data } = await axios({
      signal: options.signal,
      method: "GET",
      url: `${this.apiRoot}/api/trans/vip/translate?${qs.stringify(form)}`,
    });

    return this.transform(data, options);
  }

  convertToSupportedLocalesForGoogleCloud(locale: string): string {
    return locale.split(/[-_]/)[0] ?? locale;
  }

  getSign({ appid, salt, query, secret }: BaiduSignOptions): string {
    if (appid && salt) {
      const string = appid + query + salt + secret;
      const md5 = crypto.createHash("md5");
      md5.update(string);
      return md5.digest("hex");
    }
    return "";
  }

  transform(response: any, options: TranslateOptions): TranslateResult {
    const { text } = options;

    const r: TranslateResult = {
      text,
      to: response.to,
      from: response.from,
      response,
      linkToResult: `${this.apiLink}/#${response.from}/${response.to}/${text}`,
    };

    if (response.trans_result)
      r.result = response.trans_result.map((v: any) => v.dst);
    else r.error = new Error(`[${response.error_code}] ${response.error_msg}`);

    return r;
  }
}
