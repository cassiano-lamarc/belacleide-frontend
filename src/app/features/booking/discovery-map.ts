import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import type * as Leaflet from 'leaflet';
import { Establishment } from '../../core/models';

type Point = [number, number];
export function mapPlaces(items: Establishment[]) {
  const places = new Map<string, { id: string; name: string; point: Point }>();
  for (const { id, name, latitude, longitude } of items) {
    if (
      typeof latitude === 'number' &&
      Math.abs(latitude) <= 90 &&
      typeof longitude === 'number' &&
      Math.abs(longitude) <= 180
    )
      places.set(id, { id, name, point: [latitude, longitude] });
  }
  return [...places.values()];
}
type Place = ReturnType<typeof mapPlaces>[number];
export function groupLabels(positions: { place: Place; x: number; y: number }[], width: number) {
  const groups: { left: number; top: number; places: Place[] }[] = [];
  for (const { place, x, y } of positions) {
    const overlapping = groups.find(
      (g) => Math.abs(g.left - x) < width + 8 && Math.abs(g.top - y) < 132,
    );
    if (overlapping) overlapping.places.push(place);
    else groups.push({ left: x, top: y, places: [place] });
  }
  return groups;
}

@Component({
  selector: 'app-discovery-map',
  encapsulation: ViewEncapsulation.None,
  styleUrls: ['./discovery-map.scss'],
  template: `
    <div class="discovery-map">
      <div #canvas class="map-canvas" role="region" aria-label="Mapa de estabelecimentos"></div>
      @for (group of labels(); track group.places[0].id) {
        <div
          class="map-labels"
          [style.left.px]="group.left"
          [style.top.px]="group.top"
          [style.width.px]="labelWidth()"
        >
          @for (place of group.places; track place.id) {
            <button type="button" (click)="choose.emit(place.id)">
              <svg width="16" height="20" viewBox="0 0 16 20" aria-hidden="true">
                <path
                  fill="currentColor"
                  fill-rule="evenodd"
                  d="M8 20Q0 12 0 8a8 8 0 1 1 16 0Q16 12 8 20M5 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0"
                /></svg
              >{{ place.name }}
            </button>
          }
        </div>
      }
    </div>
    @if (places().length && position()) {
      <button type="button" class="text-button" (click)="fitResults()">
        Enquadrar estabelecimentos
      </button>
    }
    @if (failed()) {
      <p role="status">Não foi possível carregar o mapa completo. Use a busca por texto.</p>
    } @else if (items().length && !places().length) {
      <p role="status">Os resultados não têm coordenadas disponíveis. Selecione pela lista.</p>
    }
  `,
})
export class DiscoveryMap {
  readonly items = input.required<Establishment[]>();
  readonly position = input<Point | null>(null);
  readonly follow = input(false);
  readonly choose = output<string>();
  readonly places = computed(() => mapPlaces(this.items()));
  readonly failed = signal(false);
  readonly labels = signal<ReturnType<typeof groupLabels>>([]);
  readonly labelWidth = signal(156);
  private readonly canvas = viewChild.required<ElementRef<HTMLElement>>('canvas');
  private readonly destroy = inject(DestroyRef);
  private readonly ready = signal(false);
  private map?: Leaflet.Map;
  private user?: Leaflet.CircleMarker;
  private pins?: Leaflet.LayerGroup;
  private lib?: typeof Leaflet;
  constructor() {
    afterNextRender(() => void this.init());
    effect(() => {
      if (!this.ready()) return;
      const map = this.map!,
        L = this.lib!,
        position = this.position(),
        places = this.places();
      this.user?.remove();
      this.pins!.clearLayers();
      for (const place of places) {
        L.circleMarker(place.point, {
          radius: 6,
          color: '#fff',
          fillColor: '#643669',
          fillOpacity: 1,
          weight: 2,
        })
          .on('click', () => this.choose.emit(place.id))
          .addTo(this.pins!);
      }
      if (position)
        this.user = L.circleMarker(position, {
          radius: 9,
          color: 'white',
          fillColor: '#1465cd',
          fillOpacity: 1,
          weight: 3,
        })
          .bindTooltip('Você está aqui')
          .addTo(map);
      if (position && this.follow()) map.setView(position, 14, { animate: false });
      else this.fitResults();
      this.layout();
    });
  }
  fitResults() {
    const places = this.places();
    if (places.length)
      this.map?.fitBounds(
        places.map((p) => p.point),
        { padding: [48, 60], maxZoom: 16, animate: false },
      );
  }
  private async init() {
    try {
      const L = await import('leaflet/dist/leaflet-src.esm.js');
      if (this.destroy.destroyed) return;
      this.lib = L;
      const canvas = this.canvas().nativeElement;
      const map = (this.map = L.map(canvas, { scrollWheelZoom: false, zoomControl: false }).setView(
        [-14.2, -51.9],
        4,
      ));
      this.destroy.onDestroy(() => map.remove());
      L.control.zoom({ zoomInTitle: 'Aproximar', zoomOutTitle: 'Afastar' }).addTo(map);
      this.pins = L.layerGroup().addTo(map);
      const url =
        document.querySelector<HTMLMetaElement>('meta[name="map-tiles"]')?.content ||
        'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
      const credit = document.querySelector<HTMLMetaElement>('meta[name="map-credit"]')?.content;
      L.tileLayer(url, {
        maxZoom: 19,
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      })
        .on('tileerror', () => this.failed.set(true))
        .addTo(map);
      if (credit) {
        const span = document.createElement('span');
        span.textContent = credit;
        map.attributionControl.addAttribution(span.innerHTML);
      }
      map.on('move resize', () => this.layout());
      if (typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
        observer.observe(canvas);
        this.destroy.onDestroy(() => observer.disconnect());
      }
      this.ready.set(true);
    } catch (error) {
      console.warn('Falha ao inicializar o mapa', error);
      this.failed.set(true);
    }
  }
  private layout() {
    const map = this.map!;
    const { x: w, y: h } = map.getSize();
    const width = Math.min(156, Math.max(80, Math.floor(w / 2) - 20));
    this.labelWidth.set(width);
    const positions = this.places().flatMap((place) => {
      const { x, y } = map.latLngToContainerPoint(place.point);
      if (x < 0 || x > w || y < 0 || y > h) return [];
      const left = Math.max(
        48,
        Math.min(w - width - 8, x + width + 16 < w ? x + 12 : x - width - 12),
      );
      const top = Math.max(8, Math.min(h - 164, y - 18));
      return [{ place, x: left, y: top }];
    });
    this.labels.set(groupLabels(positions, width));
  }
}
