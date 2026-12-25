package com.learnify.communication.delivery;

import org.springframework.web.util.HtmlUtils;

/** One plain layout for every email: heading, paragraphs and an optional button. All text is escaped. */
public final class EmailTemplate {

    private EmailTemplate() {
    }

    public static String html(String heading, String text, String link, String linkLabel) {
        StringBuilder paragraphs = new StringBuilder();
        for (String paragraph : text.split("\\n\\s*\\n")) {
            paragraphs.append("<p style=\"margin:0 0 16px;font-size:16px;line-height:1.55;color:#33413a\">")
                    .append(HtmlUtils.htmlEscape(paragraph.trim()).replace("\n", "<br>")).append("</p>");
        }
        String button = link == null ? "" : """
                <p style="margin:24px 0 8px"><a href="%s" style="display:inline-block;padding:12px 22px;border-radius:10px;\
                background:#168a40;color:#ffffff;font-size:16px;font-weight:600;text-decoration:none">%s</a></p>"""
                .formatted(HtmlUtils.htmlEscape(link), HtmlUtils.htmlEscape(linkLabel));
        return """
                <!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
                <title>%1$s</title></head>
                <body style="margin:0;padding:24px 12px;background:#f3f6f4;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif">
                <table role="presentation" width="100%%" cellpadding="0" cellspacing="0"><tr><td align="center">
                <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px">
                <tr><td style="padding:28px 28px 20px">
                <p style="margin:0 0 20px;font-size:17px;font-weight:700;color:#168a40">Learnify</p>
                <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#14211a">%1$s</h1>
                %2$s%3$s
                </td></tr></table></td></tr></table></body></html>""".formatted(HtmlUtils.htmlEscape(heading), paragraphs, button);
    }

    public static String text(String text, String link, String linkLabel) {
        return link == null ? text : text + "\n\n" + linkLabel + ": " + link;
    }
}
