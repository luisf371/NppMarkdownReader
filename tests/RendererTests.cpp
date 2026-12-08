#include "MarkdownRenderer.h"
#include "Utilities.h"

#include <cstdlib>
#include <iostream>
#include <string>

namespace {

void Require(const bool condition, const char* message) {
    if (!condition) {
        std::cerr << "FAILED: " << message << '\n';
        std::exit(1);
    }
}

} // namespace

int main() {
    nppmr::MarkdownRenderer renderer;
    nppmr::RenderOptions options;
    options.title = L"Reader test";
    options.documentDirectory = LR"(C:\Docs\Notes)";

    const auto rendered = renderer.Render(
        "# Heading\n\n- [x] done\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n"
        "![local](<images/picture one.png>)\n\n"
        "![remote](https://example.com/tracker.png)\n\n"
        "[bad](javascript:alert(1))\n\n<script>alert(1)</script>", options);

    Require(rendered.success, "Markdown should render");
    Require(rendered.html.find("class=\"reader-toolbar\"") != std::string::npos,
        "reader header missing");
    Require(rendered.html.find("id=\"reading-progress\"") != std::string::npos,
        "reading progress missing");
    Require(rendered.html.find("--content-width:860px") != std::string::npos,
        "content width missing");
    Require(rendered.html.find("data-align=\"center\"") != std::string::npos,
        "alignment attribute missing");
    Require(rendered.html.find("data-fill=\"false\"") != std::string::npos,
        "fill attribute missing");
    Require(rendered.html.find("data-toc=\"true\"") != std::string::npos,
        "table of contents attribute missing");

    options.showHeader = false;
    const auto hiddenHeader = renderer.Render("# Heading", options);
    Require(hiddenHeader.success, "header toggle render failed");
    Require(hiddenHeader.html.find("class=\"reader-toolbar\" hidden") != std::string::npos,
        "reader header was not hidden");
    Require(hiddenHeader.html.find("id=\"reading-progress\"") != std::string::npos,
        "reading progress disappeared with header");
    options.showHeader = true;
    options.alignLeft = true;
    options.fillWidth = true;
    const auto pinnedLayout = renderer.Render("# Heading", options);
    Require(pinnedLayout.success, "layout toggle render failed");
    Require(pinnedLayout.html.find("data-align=\"left\"") != std::string::npos,
        "left alignment attribute missing");
    Require(pinnedLayout.html.find("data-fill=\"true\"") != std::string::npos,
        "fill attribute missing");
    const auto aligned = renderer.Render("| L | C | R |\n|:--|:-:|--:|\n| a \\| b | 2 | 3 |\n", options);
    Require(aligned.html.find("<th align=\"center\">C</th>") != std::string::npos &&
            aligned.html.find("<td align=\"right\">3</td>") != std::string::npos &&
            aligned.html.find("<td align=\"left\">a | b</td>") != std::string::npos,
        "table alignment or escaped pipe output missing");
    options.alignLeft = false;
    options.fillWidth = false;
    options.showToc = false;
    const auto hiddenToc = renderer.Render("# Heading", options);
    Require(hiddenToc.success, "toc toggle render failed");
    Require(hiddenToc.html.find("data-toc=\"false\"") != std::string::npos,
        "table of contents was not disabled");
    options.showToc = true;
    Require(rendered.html.find("<h1>") != std::string::npos, "heading output missing");
    Require(rendered.html.find("<table>") != std::string::npos, "table output missing");
    Require(rendered.html.find("https://document.localhost/images/picture%20one.png") != std::string::npos,
        "relative image was not rewritten");
    Require(rendered.html.find("https://reader.localhost/blocked-image.svg") != std::string::npos,
        "remote image was not blocked");
    Require(rendered.html.find("href=\"#blocked-link\"") != std::string::npos,
        "javascript link was not blocked");
    Require(rendered.html.find("<script>alert(1)</script>") == std::string::npos,
        "raw HTML script survived rendering");
    Require(rendered.html.find("&lt;script&gt;") != std::string::npos,
        "disabled raw HTML should remain visible as escaped text");

    options.allowRemoteImages = true;
    const auto remoteAllowed = renderer.Render("![remote](https://example.com/image.png)", options);
    Require(remoteAllowed.html.find("https://example.com/image.png") != std::string::npos,
        "allowed remote image was rewritten");

    const std::string traversal = nppmr::MarkdownRenderer::RewriteGeneratedUrls(
        "<img src=\"%2e%2e/secret.png\"><a href=\"../secret.md\">x</a>"
        "<img src=\"%252e%252e/secret.png\">", options);
    Require(traversal.find("document.localhost") == std::string::npos,
        "path traversal was accepted");

    const std::string plusName = nppmr::MarkdownRenderer::RewriteGeneratedUrls(
        "<img src=\"images/a+b.png\">", options);
    Require(plusName.find("images/a%2Bb.png") != std::string::npos,
        "literal plus sign was treated as form encoding");

    const std::string encodedHash = nppmr::MarkdownRenderer::RewriteGeneratedUrls(
        "<img src=\"images/chapter%231.png?size=large\">", options);
    Require(encodedHash.find("images/chapter%231.png") != std::string::npos,
        "encoded filename hash was treated as a URL fragment");
    Require(encodedHash.find("size=large") == std::string::npos,
        "local resource query was retained");

    const std::string encodedAmpersand = nppmr::MarkdownRenderer::RewriteGeneratedUrls(
        "<a href=\"https://example.com/?a=1&amp;b=2\">x</a>", options);
    Require(encodedAmpersand.find("&amp;amp;") == std::string::npos,
        "existing URL entity was double encoded");
    Require(encodedAmpersand.find("a=1&amp;b=2") != std::string::npos,
        "safe external URL was not preserved");

    const std::string driveAndAds = nppmr::MarkdownRenderer::RewriteGeneratedUrls(
        "<img src=\"C:%5cWindows%5csecret.png\"><img src=\"image.png:stream\">", options);
    Require(driveAndAds.find("document.localhost") == std::string::npos,
        "absolute path or alternate data stream was accepted");

    const std::string devices = nppmr::MarkdownRenderer::RewriteGeneratedUrls(
        "<img src=\"NUL.png\"><img src=\"images/COM1.txt\">"
        "<img src=\"images/secret.png.%20\">", options);
    Require(devices.find("document.localhost") == std::string::npos,
        "Windows device name or trailing-dot/space path was accepted");

    // URLs are decoded exactly once: a literal "%20" or "&amp;" in a file name
    // must survive, while once-decoded dot segments stay rejected.
    const std::string literalNames = nppmr::MarkdownRenderer::RewriteGeneratedUrls(
        "<img src=\"images/report%2520final.png\"><img src=\"a&amp;amp;b.png\">", options);
    Require(literalNames.find("https://document.localhost/images/report%2520final.png") != std::string::npos &&
            literalNames.find("https://document.localhost/a%26amp%3Bb.png") != std::string::npos,
        "file names with literal escapes were decoded twice");
    const std::string encodedTraversal = nppmr::MarkdownRenderer::RewriteGeneratedUrls(
        "<img src=\"a/%2e%2e/%2e%2e/secret.png\"><img src=\"dir%255c..%255cx.png\">"
        "<img src=\"x.png%253Astream\">", options);
    Require(encodedTraversal.find("document.localhost") == std::string::npos,
        "encoded dot segment or separator was accepted");
    const auto resolved = nppmr::ResolveSafeRelativePath(LR"(C:\Docs)", "images/report%2520final.png");
    Require(resolved && resolved->filename() == L"report%20final.png",
        "request path did not resolve to the literally named file");

    const std::string mixed = nppmr::MarkdownRenderer::RewriteGeneratedUrls(
        "<a title=\"t\" href=\"notes.md\">x</a><img src=\"a.png\" alt=\"src=&quot;b.png&quot;\">"
        "<a href=\"javascript:x\">y</a>", options);
    Require(mixed.find("href=\"https://document.localhost/notes.md\"") != std::string::npos &&
            mixed.find("src=\"https://document.localhost/a.png\"") != std::string::npos &&
            mixed.find("href=\"#blocked-link\"") != std::string::npos &&
            mixed.find("title=\"t\"") != std::string::npos &&
            mixed.find("alt=\"src=&quot;b.png&quot;\"") != std::string::npos,
        "mixed attributes were not rewritten exactly once each");

    std::string manyLinks;
    for (int i = 0; i < 20000; ++i) manyLinks += "[l](page" + std::to_string(i) + ".md) ![i](i" + std::to_string(i) + ".png)\n";
    const auto manyRendered = renderer.Render(manyLinks, options);
    Require(manyRendered.success &&
            manyRendered.html.find("https://document.localhost/page0.md") != std::string::npos &&
            manyRendered.html.find("https://document.localhost/page19999.md") != std::string::npos &&
            manyRendered.html.find("https://document.localhost/i19999.png") != std::string::npos,
        "long document links were not all rewritten");

    std::cout << "All renderer tests passed.\n";
    return 0;
}
