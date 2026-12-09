/** 卡片翻面换内容：先转过去，换完再转回来 */
export function flipSwap(card: HTMLElement, update: () => void, ms = 250): Promise<void> {
  card.classList.add("flip");
  return new Promise((resolve) =>
    setTimeout(() => {
      update();
      card.classList.remove("flip");
      resolve();
    }, ms),
  );
}
