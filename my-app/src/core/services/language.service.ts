export class LanguageService {
  private readonly defaultLanguage = "en-US";

  detectFromAcceptLanguageHeader(acceptLanguage: string | null) {
    return acceptLanguage?.split(/[,;]/)[0] || this.defaultLanguage;
  }
}
