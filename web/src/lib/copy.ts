/**
 * Copy text to the clipboard without depending on the async Clipboard API,
 * which rejects when permissions are denied, the page is unfocused, or the
 * origin is not treated as secure. A temporary off-screen textarea +
 * execCommand("copy") runs synchronously inside the click handler (so it
 * keeps user activation) and needs no permission prompt; the async API is
 * the fallback. Returns false only if both paths fail - callers should
 * also render the text visibly so it can always be selected by hand.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "0";
    ta.style.left = "0";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    ta.remove();
    if (ok) return true;
  } catch {
    // Fall through to the async Clipboard API.
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
