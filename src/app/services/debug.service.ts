import { Injectable, Injector } from '@angular/core';
import { Router, NavigationEnd, Event as RouterEvent } from '@angular/router';
import { filter } from 'rxjs/operators';
import { Subject, Observable } from 'rxjs';

export interface DebugLog {
  timestamp: Date;
  level: 'log' | 'warn' | 'error' | 'info' | 'debug';
  component: string;
  message: string;
  data?: any;
  stack?: string;
}

export interface DebugStats {
  totalLogs: number;
  logCount: number;
  warnCount: number;
  errorCount: number;
  infoCount: number;
  debugCount: number;
  componentStats: { [key: string]: number };
  lastLog?: DebugLog;
}

@Injectable({
  providedIn: 'root'
})
export class DebugService {
  private debugPrefix = '[DebugService]';
  private serviceId = Math.random().toString(36).substr(2, 9);
  
  // Debug configuration
  private isDebugEnabled = true;
  private logLevel: 'log' | 'warn' | 'error' | 'info' | 'debug' = 'debug';
  private maxLogs = 1000;
  private enableConsoleLogging = true;
  private enablePerformanceMonitoring = true;
  
  // Log storage
  private logs: DebugLog[] = [];
  private componentStats: { [key: string]: number } = {};
  
  // Performance monitoring
  private performanceMarks = new Map<string, number>();
  private performanceMeasures: Array<{ name: string; duration: number; timestamp: Date }> = [];
  
  // Event streams
  private logAdded$ = new Subject<DebugLog>();
  private errorOccurred$ = new Subject<DebugLog>();
  
  // Router monitoring
  private routeChanges: Array<{ url: string; timestamp: Date }> = [];

  constructor(private injector: Injector) {
    console.log(`${this.debugPrefix} [${this.serviceId}] Debug service initialized`);
    
    // Setup router monitoring if available
    this.setupRouterMonitoring();
    
    // Setup global error handling
    this.setupGlobalErrorHandling();
    
    // Setup performance monitoring
    this.setupPerformanceMonitoring();
    
    // Log initial state
    this.log('info', 'DebugService', 'Service initialized successfully', {
      serviceId: this.serviceId,
      debugEnabled: this.isDebugEnabled,
      logLevel: this.logLevel,
      maxLogs: this.maxLogs
    });
  }

  // Core logging methods
  log(level: 'log' | 'warn' | 'error' | 'info' | 'debug', component: string, message: string, data?: any): void {
    if (!this.isDebugEnabled || !this.shouldLog(level)) {
      return;
    }

    const logEntry: DebugLog = {
      timestamp: new Date(),
      level,
      component,
      message,
      data,
      stack: this.getStackTrace()
    };

    // Add to logs array
    this.logs.push(logEntry);
    
    // Update component stats
    this.componentStats[component] = (this.componentStats[component] || 0) + 1;
    
    // Maintain max logs limit
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }
    
    // Console logging
    if (this.enableConsoleLogging) {
      this.consoleLog(level, component, message, data);
    }
    
    // Emit events
    this.logAdded$.next(logEntry);
    if (level === 'error') {
      this.errorOccurred$.next(logEntry);
    }
  }

  // Convenience methods
  debug(component: string, message: string, data?: any): void {
    this.log('debug', component, message, data);
  }

  info(component: string, message: string, data?: any): void {
    this.log('info', component, message, data);
  }

  warn(component: string, message: string, data?: any): void {
    this.log('warn', component, message, data);
  }

  error(component: string, message: string, data?: any): void {
    this.log('error', component, message, data);
  }

  // Performance monitoring
  mark(name: string): void {
    if (!this.enablePerformanceMonitoring) return;
    
    const timestamp = performance.now();
    this.performanceMarks.set(name, timestamp);
    console.log(`${this.debugPrefix} [${this.serviceId}] Performance mark set: ${name} at ${timestamp}ms`);
  }

  measure(name: string, startMark: string, endMark: string): void {
    if (!this.enablePerformanceMonitoring) return;
    
    try {
      const startTime = this.performanceMarks.get(startMark);
      const endTime = this.performanceMarks.get(endMark);
      
      if (startTime !== undefined && endTime !== undefined) {
        const duration = endTime - startTime;
        const measure = { name, duration, timestamp: new Date() };
        
        this.performanceMeasures.push(measure);
        console.log(`${this.debugPrefix} [${this.serviceId}] Performance measure: ${name} = ${duration.toFixed(2)}ms`);
        
        // Keep only last 100 measures
        if (this.performanceMeasures.length > 100) {
          this.performanceMeasures = this.performanceMeasures.slice(-100);
        }
      }
    } catch (error) {
      console.warn(`${this.debugPrefix} [${this.serviceId}] Error measuring performance:`, error);
    }
  }

  // Component lifecycle monitoring
  componentCreated(componentName: string, componentId: string): void {
    this.info('ComponentLifecycle', `Component created: ${componentName}`, { componentId, componentName });
  }

  componentDestroyed(componentName: string, componentId: string): void {
    this.info('ComponentLifecycle', `Component destroyed: ${componentName}`, { componentId, componentName });
  }

  // Form debugging
  formValueChanged(formName: string, field: string, value: any, previousValue?: any): void {
    this.debug('FormDebug', `Form value changed: ${formName}.${field}`, {
      formName,
      field,
      value,
      previousValue,
      changeType: previousValue !== undefined ? 'update' : 'initial'
    });
  }

  formValidation(formName: string, isValid: boolean, errors?: any): void {
    this.info('FormDebug', `Form validation: ${formName}`, {
      formName,
      isValid,
      errors,
      errorCount: errors ? Object.keys(errors).length : 0
    });
  }

  // HTTP request debugging
  httpRequest(method: string, url: string, data?: any): void {
    this.debug('HttpDebug', `HTTP ${method} request`, { method, url, data, timestamp: new Date() });
  }

  httpResponse(method: string, url: string, response: any, duration: number): void {
    this.info('HttpDebug', `HTTP ${method} response`, {
      method,
      url,
      responseSize: this.getResponseSize(response),
      duration,
      timestamp: new Date()
    });
  }

  httpError(method: string, url: string, error: any, duration: number): void {
    this.error('HttpDebug', `HTTP ${method} error`, {
      method,
      url,
      error: this.sanitizeError(error),
      duration,
      timestamp: new Date()
    });
  }

  // Utility methods
  getLogs(): DebugLog[] {
    return [...this.logs];
  }

  getLogsByComponent(component: string): DebugLog[] {
    return this.logs.filter(log => log.component === component);
  }

  getLogsByLevel(level: 'log' | 'warn' | 'error' | 'info' | 'debug'): DebugLog[] {
    return this.logs.filter(log => log.level === level);
  }

  getStats(): DebugStats {
    const stats: DebugStats = {
      totalLogs: this.logs.length,
      logCount: this.logs.filter(l => l.level === 'log').length,
      warnCount: this.logs.filter(l => l.level === 'warn').length,
      errorCount: this.logs.filter(l => l.level === 'error').length,
      infoCount: this.logs.filter(l => l.level === 'info').length,
      debugCount: this.logs.filter(l => l.level === 'debug').length,
      componentStats: { ...this.componentStats },
      lastLog: this.logs[this.logs.length - 1]
    };
    
    return stats;
  }

  getPerformanceMeasures(): Array<{ name: string; duration: number; timestamp: Date }> {
    return [...this.performanceMeasures];
  }

  getRouteChanges(): Array<{ url: string; timestamp: Date }> {
    return [...this.routeChanges];
  }

  // Configuration methods
  setDebugEnabled(enabled: boolean): void {
    this.isDebugEnabled = enabled;
    this.info('DebugService', `Debug ${enabled ? 'enabled' : 'disabled'}`);
  }

  setLogLevel(level: 'log' | 'warn' | 'error' | 'info' | 'debug'): void {
    this.logLevel = level;
    this.info('DebugService', `Log level set to: ${level}`);
  }

  setMaxLogs(max: number): void {
    this.maxLogs = max;
    this.info('DebugService', `Max logs set to: ${max}`);
  }

  // Cleanup methods
  clearLogs(): void {
    this.logs = [];
    this.componentStats = {};
    this.info('DebugService', 'All logs cleared');
  }

  clearPerformanceData(): void {
    this.performanceMarks.clear();
    this.performanceMeasures = [];
    this.info('DebugService', 'Performance data cleared');
  }

  // Event streams
  onLogAdded(): Observable<DebugLog> {
    return this.logAdded$.asObservable();
  }

  onErrorOccurred(): Observable<DebugLog> {
    return this.errorOccurred$.asObservable();
  }

  // Private helper methods
  private shouldLog(level: string): boolean {
    const levels = ['debug', 'info', 'log', 'warn', 'error'];
    const currentLevelIndex = levels.indexOf(this.logLevel);
    const messageLevelIndex = levels.indexOf(level);
    return messageLevelIndex >= currentLevelIndex;
  }

  private consoleLog(
    level: 'log' | 'warn' | 'error' | 'info' | 'debug',
    component: string,
    message: string,
    data?: any
  ): void {
    const prefix = `[${component}]`;
    
    switch (level) {
      case 'error':
        console.error(prefix, message, data || '');
        break;
      case 'warn':
        console.warn(prefix, message, data || '');
        break;
      case 'info':
        console.info(prefix, message, data || '');
        break;
      case 'debug':
        console.debug(prefix, message, data || '');
        break;
      case 'log':
        console.log(prefix, message, data || '');
        break;
      default:
        console.log(prefix, message, data || '');
    }
  }

  private getStackTrace(): string {
    try {
      throw new Error();
    } catch (error) {
      return (error as Error).stack || '';
    }
  }

  private getResponseSize(response: any): string {
    try {
      const jsonString = JSON.stringify(response);
      const bytes = new Blob([jsonString]).size;
      if (bytes < 1024) return `${bytes} B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
      return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    } catch {
      return 'Unknown';
    }
  }

  private sanitizeError(error: any): any {
    if (error instanceof Error) {
      return {
        name: error.name,
        message: error.message,
        stack: error.stack
      };
    }
    return error;
  }

  private setupRouterMonitoring(): void {
    try {
      const router = this.injector.get(Router);
      router.events
        .pipe(filter((event: RouterEvent): event is NavigationEnd => event instanceof NavigationEnd))
        .subscribe((event: NavigationEnd) => {
          this.routeChanges.push({
            url: event.url,
            timestamp: new Date()
          });
          
          // Keep only last 50 route changes
          if (this.routeChanges.length > 50) {
            this.routeChanges = this.routeChanges.slice(-50);
          }
          
          this.debug('RouterDebug', `Navigation to: ${event.url}`);
        });
    } catch (error) {
      this.warn('DebugService', 'Router monitoring not available', error);
    }
  }

  private setupGlobalErrorHandling(): void {
    // Global error handler
    window.addEventListener('error', (event) => {
      this.error('GlobalError', 'Unhandled error occurred', {
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        error: event.error
      });
    });

    // Unhandled promise rejection
    window.addEventListener('unhandledrejection', (event) => {
      this.error('GlobalError', 'Unhandled promise rejection', {
        reason: event.reason,
        promise: event.promise
      });
    });
  }

  private setupPerformanceMonitoring(): void {
    if (!this.enablePerformanceMonitoring) return;
    
    // Monitor long tasks
    if ('PerformanceObserver' in window) {
      try {
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.duration > 50) { // Log tasks longer than 50ms
              this.warn('PerformanceDebug', 'Long task detected', {
                name: entry.name,
                duration: entry.duration,
                startTime: entry.startTime
              });
            }
          }
        });
        
        observer.observe({ entryTypes: ['longtask'] });
        this.info('DebugService', 'Performance monitoring enabled');
      } catch (error) {
        this.warn('DebugService', 'Performance monitoring setup failed', error);
      }
    }
  }

  // Debug methods for manual testing
  debugService(): void {
    console.log(`${this.debugPrefix} [${this.serviceId}] Service debug info:`, this.getStats());
    console.log(`${this.debugPrefix} [${this.serviceId}] Performance measures:`, this.performanceMeasures.slice(-5));
    console.log(`${this.debugPrefix} [${this.serviceId}] Recent route changes:`, this.routeChanges.slice(-5));
  }

  exportLogs(): string {
    const exportData = {
      timestamp: new Date().toISOString(),
      stats: this.getStats(),
      logs: this.logs.slice(-100), // Last 100 logs
      performance: this.performanceMeasures.slice(-50), // Last 50 measures
      routes: this.routeChanges.slice(-20) // Last 20 routes
    };
    
    return JSON.stringify(exportData, null, 2);
  }
}
