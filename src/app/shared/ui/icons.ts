import { DomSanitizer } from '@angular/platform-browser';
import { MatIconRegistry } from '@angular/material/icon';
export function registerIcons(registry: MatIconRegistry, sanitizer: DomSanitizer) {
  const paths: Record<string, string> = {
    map: '<path d="M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3ZM9 2v17m6-14v17"/>',
    calendar_add_on: '<path d="M20 11V5H4v16h7M8 3v4m8-4v4M4 10h16m-3 4v8m-4-4h8"/>',
    person: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2Z"/>',
    store: '<path d="M4 10v11h16V10M2 10l3-7h14l3 7H2M9 21v-7h6v7"/>',
    success: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    error: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/>',
    warning: '<path d="M12 3 2 21h20zM12 10v4m0 3v.1"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.1"/>',
    notifications: '<path d="M5 17h14l-2-3V9a5 5 0 0 0-10 0v5zM10 21h4"/>',
    phone: '<path d="M4 3h4l2 5-3 2a16 16 0 0 0 7 7l2-3 5 2v4q0 2-3 1C10 20 4 14 3 6Q2 3 4 3Z"/>',
    whatsapp:
      '<path d="M3 21l1.4-5A9.5 9.5 0 1 1 8 19.6Z"/><path fill="currentColor" stroke="none" d="M8 7h2l1 3-1.5 1q1 2 3.5 3.5L14 13l3 1v2q-1 2-4 1-5-2-6-7 0-2 1-3Z"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    calendar:
      '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18m-13 4h2m4 0h2"/>',
    schedule: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    settings:
      '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>',
    group:
      '<circle cx="9" cy="8" r="3"/><path d="M2 21v-3a7 7 0 0 1 14 0v3m0-17a3 3 0 0 1 0 6m3 4a6 6 0 0 1 3 5v2"/>',
    scissors:
      '<circle cx="5" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><path d="m7 7 14 14M7 17 21 3"/>',
    chevron_left: '<path d="m15 5-7 7 7 7"/>',
    chevron_right: '<path d="m9 5 7 7-7 7"/>',
    refresh: '<path d="M20 7v5h-5M4 17v-5h5M5 7a8 8 0 0 1 14-1l1 6M4 12l1 6a8 8 0 0 0 14-1"/>',
    search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
    my_location:
      '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>',
    add: '<path d="M12 4v16M4 12h16"/>',
    copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 8V3H3v12h5"/>',
    link: '<path d="m9 15 6-6m-4-2 3-3a5 5 0 0 1 7 7l-3 3M13 17l-3 3a5 5 0 0 1-7-7l3-3"/>',
    edit: '<path d="m4 16 12-12 4 4L8 20H4zM14 6l4 4"/>',
    delete: '<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  };
  for (const [name, path] of Object.entries(paths))
    registry.addSvgIconLiteral(
      name,
      sanitizer.bypassSecurityTrustHtml(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`,
      ),
    );
}
