(() => {
  const container = document.querySelector("[data-ziraat-module]");
  const rid = new URLSearchParams(location.search).get("rid");
  if (!container || !rid) return;

  const url = new URL("/fuzul-aktarim.html", location.origin);
  url.search = new URLSearchParams({ bank: "ziraat", from: "module", module: container.dataset.ziraatModule, rid });
  const frame = document.createElement("iframe");
  frame.title = "Ziraat için rapor bilgileri";
  frame.style.cssText = "display:block;width:100%;border:0";
  let observer;
  frame.addEventListener("load", () => {
    observer?.disconnect();
    const main = frame.contentDocument?.querySelector("main");
    if (!main) return;
    const resize = () => { frame.style.height = Math.ceil(main.getBoundingClientRect().bottom + 24) + "px"; };
    observer = new ResizeObserver(resize);
    observer.observe(main);
    resize();
  });
  frame.src = url.href;
  container.append(frame);
  window.addEventListener("ziraat-rapor-guncellendi", () => {
    const inputs = frame.contentDocument?.querySelectorAll(".field input, .field textarea") ?? [];
    if ([...inputs].every(input => input.value === input.defaultValue)) frame.src = url.href;
  });
})();
