import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DebugService, DebugLog, DebugStats } from '../../services/debug.service';
import { takeUntil, Subject } from 'rxjs';

@Component({
  selector: 'app-debug-panel',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './debug-panel.html',
  styleUrl: './debug-panel.css'
})
export class DebugPanel implements OnInit, OnDestroy {
  // Debug properties
  private debugPrefix = '[DebugPanel Component]';
  private componentId = Math.random().toString(36).substr(2, 9);
  private destroy$ = new Subject<void>();
  
  // Panel state
  isVisible = false;
  isMinimized = false;
  activeTab = 'logs';
  
  // Debug data
  logs: DebugLog[] = [];
  stats: DebugStats | null = null;
  performanceMeasures: Array<{ name: string; duration: number; timestamp: Date }> = [];
  routeChanges: Array<{ url: string; timestamp: Date }> = [];
  
  // Filtering and display options
  selectedLogLevel: 'all' | 'log' | 'warn' | 'error' | 'info' | 'debug' = 'all';
  selectedComponent: string = 'all';
  searchTerm: string = '';
  maxLogsToShow = 100;
  
  // Auto-refresh
  autoRefresh = true;
  refreshInterval = 2000; // 2 seconds
  private refreshTimer: any;

  constructor(
    private debugService: DebugService,
    private cdr: ChangeDetectorRef
  ) {
    console.log(`${this.debugPrefix} [${this.componentId}] Constructor called`);
  }

  ngOnInit() {
    console.log(`${this.debugPrefix} [${this.componentId}] ngOnInit called`);
    
    try {
      this.setupSubscriptions();
      this.loadInitialData();
      this.startAutoRefresh();
      
      console.log(`${this.debugPrefix} [${this.componentId}] Component initialized successfully`);
    } catch (error) {
      console.error(`${this.debugPrefix} [${this.componentId}] Error in ngOnInit:`, error);
    }
  }

  ngOnDestroy() {
    console.log(`${this.debugPrefix} [${this.componentId}] ngOnDestroy called`);
    this.stopAutoRefresh();
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setupSubscriptions() {
    console.log(`${this.debugPrefix} [${this.componentId}] Setting up subscriptions...`);
    
    // Subscribe to new logs
    this.debugService.onLogAdded()
      .pipe(takeUntil(this.destroy$))
      .subscribe(log => {
        this.logs.unshift(log);
        this.updateStats();
        this.cdr.detectChanges();
      });

    // Subscribe to errors
    this.debugService.onErrorOccurred()
      .pipe(takeUntil(this.destroy$))
      .subscribe(errorLog => {
        console.warn(`${this.debugPrefix} [${this.componentId}] Error logged:`, errorLog);
        // You could add visual indicators for errors here
      });
  }

  private loadInitialData() {
    console.log(`${this.debugPrefix} [${this.componentId}] Loading initial data...`);
    
    this.logs = this.debugService.getLogs();
    this.performanceMeasures = this.debugService.getPerformanceMeasures();
    this.routeChanges = this.debugService.getRouteChanges();
    this.updateStats();
    
    console.log(`${this.debugPrefix} [${this.componentId}] Initial data loaded:`, {
      logCount: this.logs.length,
      performanceCount: this.performanceMeasures.length,
      routeCount: this.routeChanges.length
    });
  }

  private startAutoRefresh() {
    if (this.autoRefresh && this.refreshInterval > 0) {
      this.refreshTimer = setInterval(() => {
        this.refreshData();
      }, this.refreshInterval);
      
      console.log(`${this.debugPrefix} [${this.componentId}] Auto-refresh started with ${this.refreshInterval}ms interval`);
    }
  }

  private stopAutoRefresh() {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = null;
      console.log(`${this.debugPrefix} [${this.componentId}] Auto-refresh stopped`);
    }
  }

  refreshData() {
    this.logs = this.debugService.getLogs();
    this.performanceMeasures = this.debugService.getPerformanceMeasures();
    this.routeChanges = this.debugService.getRouteChanges();
    this.updateStats();
    this.cdr.detectChanges();
  }

  private updateStats() {
    this.stats = this.debugService.getStats();
  }

  // Public methods
  togglePanel() {
    this.isVisible = !this.isVisible;
    console.log(`${this.debugPrefix} [${this.componentId}] Panel visibility toggled:`, this.isVisible);
    
    if (this.isVisible) {
      this.refreshData();
    }
  }

  minimizePanel() {
    this.isMinimized = !this.isMinimized;
    console.log(`${this.debugPrefix} [${this.componentId}] Panel minimized:`, this.isMinimized);
  }

  setActiveTab(tab: string) {
    this.activeTab = tab;
    console.log(`${this.debugPrefix} [${this.componentId}] Active tab changed to:`, tab);
  }

  clearLogs() {
    console.log(`${this.debugPrefix} [${this.componentId}] Clearing logs...`);
    this.debugService.clearLogs();
    this.refreshData();
  }

  clearPerformanceData() {
    console.log(`${this.debugPrefix} [${this.componentId}] Clearing performance data...`);
    this.debugService.clearPerformanceData();
    this.refreshData();
  }

  exportDebugData() {
    console.log(`${this.debugPrefix} [${this.componentId}] Exporting debug data...`);
    const exportData = this.debugService.exportLogs();
    
    // Create and download file
    const blob = new Blob([exportData], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `debug-data-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
    a.click();
    window.URL.revokeObjectURL(url);
    
    console.log(`${this.debugPrefix} [${this.componentId}] Debug data exported successfully`);
  }

  toggleAutoRefresh() {
    this.autoRefresh = !this.autoRefresh;
    console.log(`${this.debugPrefix} [${this.componentId}] Auto-refresh toggled:`, this.autoRefresh);
    
    if (this.autoRefresh) {
      this.startAutoRefresh();
    } else {
      this.stopAutoRefresh();
    }
  }

  setRefreshInterval(interval: number) {
    this.refreshInterval = interval;
    console.log(`${this.debugPrefix} [${this.componentId}] Refresh interval set to:`, interval);
    
    if (this.autoRefresh) {
      this.stopAutoRefresh();
      this.startAutoRefresh();
    }
  }

  // Filtering methods
  getFilteredLogs(): DebugLog[] {
    let filtered = [...this.logs];
    
    // Filter by level
    if (this.selectedLogLevel !== 'all') {
      filtered = filtered.filter(log => log.level === this.selectedLogLevel);
    }
    
    // Filter by component
    if (this.selectedComponent !== 'all') {
      filtered = filtered.filter(log => log.component === this.selectedComponent);
    }
    
    // Filter by search term
    if (this.searchTerm.trim()) {
      const term = this.searchTerm.toLowerCase();
      filtered = filtered.filter(log => 
        log.message.toLowerCase().includes(term) ||
        log.component.toLowerCase().includes(term) ||
        (log.data && JSON.stringify(log.data).toLowerCase().includes(term))
      );
    }
    
    // Limit number of logs
    return filtered.slice(0, this.maxLogsToShow);
  }

  getAvailableComponents(): string[] {
    const components = new Set(this.logs.map(log => log.component));
    return Array.from(components).sort();
  }

  getLogLevelCount(level: string): number {
    return this.logs.filter(log => log.level === level).length;
  }

  // Utility methods
  formatTimestamp(timestamp: Date): string {
    return timestamp.toLocaleTimeString();
  }

  formatDuration(duration: number): string {
    if (duration < 1000) return `${duration.toFixed(2)}ms`;
    return `${(duration / 1000).toFixed(2)}s`;
  }

  getLogLevelClass(level: string): string {
    switch (level) {
      case 'error': return 'log-error';
      case 'warn': return 'log-warn';
      case 'info': return 'log-info';
      case 'debug': return 'log-debug';
      default: return 'log-default';
    }
  }

  // Debug methods
  debugComponent() {
    console.log(`${this.debugPrefix} [${this.componentId}] Manual debug triggered`);
    
    console.log(`${this.debugPrefix} [${this.componentId}] Component State:`, {
      isVisible: this.isVisible,
      isMinimized: this.isMinimized,
      activeTab: this.activeTab,
      logCount: this.logs.length,
      autoRefresh: this.autoRefresh,
      refreshInterval: this.refreshInterval,
      componentId: this.componentId
    });
    
    console.log(`${this.debugPrefix} [${this.componentId}] Filter State:`, {
      selectedLogLevel: this.selectedLogLevel,
      selectedComponent: this.selectedComponent,
      searchTerm: this.searchTerm,
      maxLogsToShow: this.maxLogsToShow
    });
    
    // Force change detection
    this.cdr.detectChanges();
    console.log(`${this.debugPrefix} [${this.componentId}] Change detection completed`);
  }

  // Performance monitoring
  startPerformanceMark(name: string) {
    this.debugService.mark(name);
  }

  endPerformanceMark(name: string, startMark: string) {
    this.debugService.measure(name, startMark, name);
  }

  // Component lifecycle tracking
  onComponentCreated(componentName: string, componentId: string) {
    this.debugService.componentCreated(componentName, componentId);
  }

  onComponentDestroyed(componentName: string, componentId: string) {
    this.debugService.componentDestroyed(componentName, componentId);
  }

  // TrackBy function for ngFor optimization
  trackByLog(index: number, log: DebugLog): string {
    return log.timestamp.getTime().toString() + log.component + log.level;
  }
}
