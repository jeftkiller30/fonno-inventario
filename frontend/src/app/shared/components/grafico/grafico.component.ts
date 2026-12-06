import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  ViewChild,
} from "@angular/core";
import { Chart, registerables } from "chart.js";
Chart.register(...registerables);
@Component({
  selector: "app-chart",
  standalone: true,
  templateUrl: "./grafico.component.html",
  styleUrl: "./grafico.component.scss",
})
export class GraficoComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() data: { label: string; value: number }[] = [];
  @Input() type: "bar" | "line" | "doughnut" = "bar";
  @Input() label = "Gráfico";
  @Input() hideXLabels = false;
  @Input() animate = true;
  @ViewChild("canvas") canvas!: ElementRef<HTMLCanvasElement>;
  chart?: Chart;
  ngAfterViewInit() {
    this.render();
  }
  ngOnChanges() {
    if (this.canvas) this.render();
  }
  ngOnDestroy() {
    this.chart?.destroy();
  }
  render() {
    this.chart?.destroy();
    this.chart = new Chart(this.canvas.nativeElement, {
      type: this.type,
      data: {
        labels: this.data.map((d) => d.label),
        datasets: [
          {
            label: this.label,
            data: this.data.map((d) => d.value),
            backgroundColor:
              this.type === "line"
                ? "#e8f0ff"
                : ["#ff870b", "#3686fa", "#10ba85", "#ed565d", "#a277ed"],
            borderColor: this.type === "line" ? "#3686fa" : "transparent",
            borderWidth: 2,
            borderRadius: this.type === "bar" ? 6 : 0,
            barPercentage: 0.55,
            fill: this.type === "line",
            tension: 0.35,
          } as any,
        ],
      },
      options: {
        animation: this.animate ? undefined : false,
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: this.type === "doughnut", position: "bottom" },
        },
        scales:
          this.type === "doughnut"
            ? {}
            : {
                y: { beginAtZero: true, grid: { color: "#edf0f5" } },
                x: {
                  grid: { display: false },
                  ticks: { display: !this.hideXLabels },
                },
              },
      },
    });
  }
}
