import type { AnchorHTMLAttributes, MouseEvent } from "react";

interface Props extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  href: string;
  onNavigate: (path: string) => void;
}

/** A normal link that navigates inside the app without a page reload (new tab / modifier clicks still work). */
export function RouteLink({ href, onNavigate, onClick, children, ...rest }: Props) {
  function handle(e: MouseEvent<HTMLAnchorElement>) {
    onClick?.(e);
    const modified = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;
    const external = href.includes("#") && href.split("#")[0] !== window.location.pathname && href.split("#")[0] !== "";
    if (e.defaultPrevented || modified || rest.target === "_blank") return;
    if (href.startsWith("/#")) {
      // a section of the home page
      if (window.location.pathname === "/") return; // let the browser scroll to the anchor
      e.preventDefault();
      onNavigate("/");
      const id = href.slice(2);
      setTimeout(() => document.getElementById(id)?.scrollIntoView(), 0);
      return;
    }
    if (external) return;
    e.preventDefault();
    onNavigate(href);
  }
  return (
    <a href={href} onClick={handle} {...rest}>
      {children}
    </a>
  );
}
