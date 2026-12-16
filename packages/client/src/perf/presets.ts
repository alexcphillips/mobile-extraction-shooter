/** One-tap stress settings, so the phone needs no URL typing. Each reloads the page. */
const PRESETS: readonly [label: string, search: string][] = [
  ['Default', ''],
  ['0 chars', '?chars=0'],
  ['30 chars', '?chars=30'],
  ['6000 boxes', '?boxes=6000'],
  ['dpr 3', '?dpr=3'],
  ['All', '?chars=30&boxes=6000&dpr=3'],
  ['Lit', '?lit=1'],
  ['Shadows', '?shadows=1024'],
  ['Shadows 2048', '?shadows=2048&shadowArea=50'],
  ['8 lights', '?lights=8'],
  ['Shadows + 8 lights', '?shadows=1024&lights=8'],
  ['Raid materials', '?flashes=0'],
  ['4 flashes', '?flashes=4'],
];

export function mountPresets(el: HTMLElement): void {
  for (const [label, search] of PRESETS) {
    const button = document.createElement('button');
    button.textContent = label;
    button.classList.toggle('active', location.search === search);
    button.addEventListener('click', () => {
      location.search = search;
      // Setting an empty search on a URL without one doesn't navigate.
      if (search === '' && location.search === '') location.reload();
    });
    el.append(button);
  }
}
