import * as React from "react";
import {
    CodeBlock,
    CodeBlockBody,
    CodeBlockContent,
    CodeBlockHeader,
    CodeBlockItem,
    type BundledLanguage,
} from "@/components/kibo-ui/code-block";

/**
 * A simple markdown parser that converts common markdown syntax to React elements.
 * Supports inline elements:
 * - **bold** text
 * - *italic* text
 * - `inline code`
 * - [links](url)
 */
export function parseInlineMarkdown(text: string): React.ReactNode[] {
    if (!text) return [];

    const result: React.ReactNode[] = [];
    let remaining = text;
    let keyCounter = 0;

    const patterns: {
        regex: RegExp;
        render: (match: string, content: string, extra?: string) => React.ReactNode;
    }[] = [
            // Bold: **text**
            {
                regex: /\*\*([^*]+)\*\*/,
                render: (_match: string, content: string) => (
                    <strong key={`bold-${keyCounter++}`} className="font-semibold text-foreground">
                        {content}
                    </strong>
                ),
            },
            // Italic: *text*
            {
                regex: /(?<!\*)\*([^*]+)\*(?!\*)/,
                render: (_match: string, content: string) => (
                    <em key={`italic-${keyCounter++}`} className="italic">
                        {content}
                    </em>
                ),
            },
            // Inline code: `code`
            {
                regex: /`([^`]+)`/,
                render: (_match: string, content: string) => (
                    <code
                        key={`code-${keyCounter++}`}
                        className="px-1.5 py-0.5 rounded bg-muted text-sm font-mono text-primary"
                    >
                        {content}
                    </code>
                ),
            },
            // Links: [text](url)
            {
                regex: /\[([^\]]+)\]\(([^)]+)\)/,
                render: (_match: string, linkText: string, url?: string) => (
                    <a
                        key={`link-${keyCounter++}`}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary underline underline-offset-4 hover:text-primary/80"
                    >
                        {linkText}
                    </a>
                ),
            },
        ];

    while (remaining.length > 0) {
        let earliestMatch: {
            pattern: (typeof patterns)[0];
            match: RegExpExecArray;
            index: number;
        } | null = null;

        for (const pattern of patterns) {
            const match = pattern.regex.exec(remaining);
            if (match && (earliestMatch === null || match.index < earliestMatch.index)) {
                earliestMatch = { pattern, match, index: match.index };
            }
        }

        if (earliestMatch) {
            if (earliestMatch.index > 0) {
                result.push(remaining.slice(0, earliestMatch.index));
            }
            const { pattern, match } = earliestMatch;
            result.push(pattern.render(match[0], match[1], match[2]));
            remaining = remaining.slice(earliestMatch.index + match[0].length);
        } else {
            result.push(remaining);
            break;
        }
    }

    return result;
}

// Keep backward compatibility
export const parseMarkdown = parseInlineMarkdown;

/**
 * Component that renders markdown text with support for common formatting (inline only).
 */
export function MarkdownText({
    children,
    className = "",
}: {
    children: string;
    className?: string;
}) {
    const parsed = parseInlineMarkdown(children);
    return <span className={className}>{parsed}</span>;
}



/**
 * Renders markdown content as a paragraph with proper styling (inline only).
 */
export function MarkdownParagraph({
    children,
    className = "",
}: {
    children: string;
    className?: string;
}) {
    const parsed = parseInlineMarkdown(children);
    return <p className={className}>{parsed}</p>;
}

/**
 * Simple code block component for use in markdown
 */
function SimpleCodeBlock({
    code,
    language,
    blockKey,
}: {
    code: string;
    language: string;
    blockKey: number;
}) {
    const lang = (language || "plaintext") as BundledLanguage;

    return (
        <div key={`codeblock-${blockKey}`} className="my-3">
            <CodeBlock
                data={[{ language: lang, filename: `code.${lang}`, code }]}
                defaultValue={lang}
            >
                <CodeBlockHeader className="py-2 px-4 text-xs text-muted-foreground bg-muted/50">
                    {language || "code"}
                </CodeBlockHeader>
                <CodeBlockBody>
                    {(item) => (
                        <CodeBlockItem key={item.language} value={item.language} lineNumbers={true}>
                            <CodeBlockContent language={item.language as BundledLanguage}>
                                {item.code}
                            </CodeBlockContent>
                        </CodeBlockItem>
                    )}
                </CodeBlockBody>
            </CodeBlock>
        </div>
    );
}

/**
 * Full markdown renderer that supports block-level elements:
 * - Headers (# ## ### ####)
 * - Code blocks (```) with syntax highlighting
 * - Paragraphs with inline formatting
 */
export function MarkdownContent({
    children,
    className = "",
}: {
    children: string;
    className?: string;
}) {
    if (!children) return null;

    const blocks: React.ReactNode[] = [];
    const lines = children.split("\n");
    let i = 0;
    let blockKey = 0;

    while (i < lines.length) {
        const line = lines[i];

        // Check for code block start
        if (line.trim().startsWith("```")) {
            const codeLines: string[] = [];
            const language = line.trim().slice(3).trim(); // Get language if specified
            i++;

            // Collect lines until closing ```
            while (i < lines.length && !lines[i].trim().startsWith("```")) {
                codeLines.push(lines[i]);
                i++;
            }
            i++; // Skip closing ```

            blocks.push(
                <SimpleCodeBlock
                    key={`codeblock-${blockKey}`}
                    code={codeLines.join("\n")}
                    language={language}
                    blockKey={blockKey++}
                />
            );
            continue;
        }

        // Check for headers
        const headerMatch = line.match(/^(#{1,6})\s+(.+)$/);
        if (headerMatch) {
            const level = headerMatch[1].length;
            const text = headerMatch[2];
            const headerClasses: Record<number, string> = {
                1: "text-2xl font-semibold mt-6 mb-3",
                2: "text-xl font-semibold mt-5 mb-2",
                3: "text-lg font-medium mt-4 mb-2",
                4: "text-base font-medium mt-3 mb-1.5 text-muted-foreground",
                5: "text-sm font-medium mt-2 mb-1 text-muted-foreground",
                6: "text-sm font-medium mt-2 mb-1 text-muted-foreground",
            };

            const headingStyle = { fontFamily: '"Work Sans", sans-serif' };
            const headingKey = `header-${blockKey++}`;
            const headingContent = parseInlineMarkdown(text);

            if (level === 1) {
                blocks.push(<h1 key={headingKey} className={headerClasses[1]} style={headingStyle}>{headingContent}</h1>);
            } else if (level === 2) {
                blocks.push(<h2 key={headingKey} className={headerClasses[2]} style={headingStyle}>{headingContent}</h2>);
            } else if (level === 3) {
                blocks.push(<h3 key={headingKey} className={headerClasses[3]} style={headingStyle}>{headingContent}</h3>);
            } else if (level === 4) {
                blocks.push(<h4 key={headingKey} className={headerClasses[4]} style={headingStyle}>{headingContent}</h4>);
            } else if (level === 5) {
                blocks.push(<h5 key={headingKey} className={headerClasses[5]} style={headingStyle}>{headingContent}</h5>);
            } else {
                blocks.push(<h6 key={headingKey} className={headerClasses[6]} style={headingStyle}>{headingContent}</h6>);
            }
            i++;
            continue;
        }

        // Check for empty line
        if (line.trim() === "") {
            i++;
            continue;
        }

        // Regular paragraph - collect consecutive non-empty lines
        const paragraphLines: string[] = [line];
        i++;
        while (
            i < lines.length &&
            lines[i].trim() !== "" &&
            !lines[i].trim().startsWith("```") &&
            !lines[i].match(/^#{1,6}\s+/)
        ) {
            paragraphLines.push(lines[i]);
            i++;
        }

        blocks.push(
            <p key={`para-${blockKey++}`} className="text-sm leading-relaxed text-foreground/90 my-2">
                {parseInlineMarkdown(paragraphLines.join(" "))}
            </p>
        );
    }

    return <div className={className}>{blocks}</div>;
}
