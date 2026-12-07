// Documentação: menu lateral por grupo e o Markdown da página aberta. O conteúdo é nosso e vem do build, não de entrada do usuário.
import { Marked } from "marked"
import { type MouseEvent, useMemo } from "react"
import { docPages } from "@/docs/pages"
import { useLang } from "@/lib/i18n"
import { cn } from "@/lib/utils"

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

const ICON =
    'xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"'

// bloco de código com botão de copiar (o clique é tratado por delegação no DocsPage); links externos abrem em outra aba
const render = (body: string, copyLabel: string) =>
    (
        new Marked({
            renderer: {
                code: ({ text }) =>
                    `<div class="group/code relative"><button type="button" data-copy aria-label="${copyLabel}" class="group/copy border-border bg-background text-muted-foreground hover:text-foreground absolute top-2 right-2 z-10 flex size-8 items-center justify-center rounded-md border transition-opacity sm:opacity-0 sm:group-hover/code:opacity-100 focus-visible:border-ring focus-visible:ring-ring/30 focus-visible:opacity-100 focus-visible:ring-2 data-copied:cursor-default data-copied:opacity-100 outline-none"><svg ${ICON} class="group-data-copied/copy:hidden"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg><svg ${ICON} class="text-primary hidden group-data-copied/copy:block"><path d="M20 6 9 17l-5-5"/></svg></button><pre><code>${escapeHtml(text)}</code></pre></div>`,
            },
        }).parse(body, { async: false }) as string
    ).replace(/<a href="(https?:)/g, '<a target="_blank" rel="noreferrer" href="$1')

const copyCode = (event: MouseEvent<HTMLElement>, copiedLabel: string) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-copy]")
    const code = button?.parentElement?.querySelector("code")?.textContent
    // enquanto mostra "copiado" o botão fica travado: só volta a copiar depois de liberar
    if (!button || !code || button.hasAttribute("data-copied")) return
    const label = button.getAttribute("aria-label") ?? ""
    navigator.clipboard.writeText(code).then(() => {
        button.dataset.copied = ""
        button.setAttribute("aria-disabled", "true")
        button.setAttribute("aria-label", copiedLabel)
        setTimeout(() => {
            delete button.dataset.copied
            button.removeAttribute("aria-disabled")
            button.setAttribute("aria-label", label)
        }, 2000)
    })
}

export function DocsPage({ slug }: { slug?: string }) {
    const { lang, c } = useLang()
    const pages = docPages[lang]
    const groups = [...new Set(pages.map((item) => item.group))]
    const page = pages.find((item) => item.slug === slug) ?? pages[0]
    const html = useMemo(() => render(page.body, c.docs.copy), [page, c.docs.copy])
    return (
        <main className="mx-auto grid w-full max-w-6xl gap-10 px-6 pt-28 pb-20 md:grid-cols-[14rem_1fr]">
            <nav aria-label={c.docs.menu} className="md:sticky md:top-24 md:self-start">
                {groups.map((group) => (
                    <div key={group} className="mb-5">
                        <p className="text-muted-foreground mb-1.5 px-3 text-xs font-medium tracking-wide uppercase">
                            {group}
                        </p>
                        <ul className="flex flex-col gap-0.5">
                            {pages
                                .filter((item) => item.group === group)
                                .map((item) => (
                                    <li key={item.slug}>
                                        <a
                                            href={`#/docs/${item.slug}`}
                                            aria-current={item.slug === page.slug ? "page" : undefined}
                                            className={cn(
                                                "block rounded-md px-3 py-1.5 text-sm transition-colors",
                                                item.slug === page.slug
                                                    ? "bg-muted text-foreground font-medium"
                                                    : "text-muted-foreground hover:text-foreground",
                                            )}
                                        >
                                            {item.title}
                                        </a>
                                    </li>
                                ))}
                        </ul>
                    </div>
                ))}
            </nav>
            <article className="min-w-0">
                {/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: delegação do clique dos botões de copiar, que são <button> nativos (teclado funciona) */}
                <div
                    onClick={(event) => copyCode(event, c.docs.copied)}
                    className="prose prose-neutral dark:prose-invert prose-a:text-primary prose-a:no-underline prose-a:hover:underline prose-code:before:content-none prose-code:after:content-none prose-code:rounded prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5 prose-code:font-mono prose-code:text-[0.85em] prose-pre:bg-muted prose-pre:text-foreground prose-pre:border prose-pre:border-border max-w-none [&_pre_code]:bg-transparent [&_pre_code]:p-0"
                    // biome-ignore lint/security/noDangerouslySetInnerHtml: Markdown do próprio repositório, renderizado no build
                    dangerouslySetInnerHTML={{ __html: html }}
                />
            </article>
        </main>
    )
}
