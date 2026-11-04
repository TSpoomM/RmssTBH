import { describe, expect, it } from "vitest";

import { navigationIcons } from "../../components/layout/navigationIcons";

import { application } from "@/src/core/application";
import { getDictionary } from "@/src/i18n/dictionary";

describe("navigation metadata", () => {
  it("has localized labels and an icon for every registered page", () => {
    const thai = getDictionary("th").sidebar.items;
    const english = getDictionary("en").sidebar.items;

    for (const page of application.pages.getAll()) {
      expect(thai[page.key]).toBeTruthy();
      expect(english[page.key]).toBeTruthy();
      expect(navigationIcons[page.key]).toBeDefined();
      expect(page.toNavItem()).toMatchObject({
        key: page.key,
        href: page.href,
      });
    }

    expect(thai.quality).toBe("การทดสอบ และ คุณภาพ");
    expect(english.analysis).toBe("Custom");
  });
});
