import { describe, expect, it } from "vitest";
import { cleanJobUrl, findDuplicates, sanitizeHttpUrl } from "../duplicate.js";

describe("duplicate detection and URL cleaning", () => {
  it("strips tracking params and hash while preserving job ID query params", () => {
    const cleaned = cleanJobUrl(
      "https://Example.com/jobs/view/?jobId=9876&utm_source=linkedin&utm_campaign=fall&ref=abc&trk=xyz#apply",
    );
    expect(cleaned).toBe("https://example.com/jobs/view?jobId=9876");
  });

  it("keeps only http/https URLs", () => {
    expect(sanitizeHttpUrl("https://example.com/job")).toBe("https://example.com/job");
    expect(sanitizeHttpUrl("http://example.com/job")).toBe("http://example.com/job");
    expect(sanitizeHttpUrl("javascript:alert(1)")).toBe("");
    expect(sanitizeHttpUrl("data:text/html,hi")).toBe("");
  });

  it("matches duplicates by cleaned URL first, else normalized company and role", () => {
    const existing = [
      { id: "1", company: "Acme Corp", role: "Backend Engineer", url: "https://jobs.acme.com/?id=42&utm_source=naukri" },
      { id: "2", company: "Northwind Labs", role: "Frontend Dev", url: "" },
    ];
    expect(
      findDuplicates({ company: "Other", role: "Other", url: "https://jobs.acme.com/?id=42&ref=email#top" }, existing),
    ).toEqual([{ application: existing[0], reason: "url" }]);

    expect(
      findDuplicates({ company: "  northwind-labs  ", role: "frontend dev!", url: "" }, existing),
    ).toEqual([{ application: existing[1], reason: "company_role" }]);

    expect(findDuplicates({ company: "New Co", role: "SWE", url: "" }, existing)).toEqual([]);
  });
});
