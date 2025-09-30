import { Component, signal, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { NgIf } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { DebugPanel } from './components/debug-panel/debug-panel';
import { DebugService } from './services/debug.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [ RouterOutlet, RouterLink, RouterLinkActive, NgIf, DebugPanel],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit, OnDestroy {
  protected readonly title = signal('employee-management');
  private debugPrefix = '[App Component]';
  private componentId = Math.random().toString(36).substr(2, 9);

  // App state properties
  isLoading = false;
  hasError = false;
  errorMessage = '';

  constructor(
    private cdr: ChangeDetectorRef,
    private debugService: DebugService
  ) {
    console.log(`${this.debugPrefix} [${this.componentId}] Constructor called`);
    console.log(`${this.debugPrefix} [${this.componentId}] Angular version:`, this.getAngularVersion());
  }

  ngOnInit() {
    console.log(`${this.debugPrefix} [${this.componentId}] ngOnInit called`);
    console.log(`${this.debugPrefix} [${this.componentId}] Component initialized with title:`, this.title());
    
    // Debug component state
    this.logComponentState();
  }

  ngOnDestroy() {
    console.log(`${this.debugPrefix} [${this.componentId}] ngOnDestroy called`);
    console.log(`${this.debugPrefix} [${this.componentId}] Component being destroyed`);
  }

  // App methods
  retryOperation() {
    console.log(`${this.debugPrefix} [${this.componentId}] Retry operation triggered`);
    this.hasError = false;
    this.errorMessage = '';
    this.cdr.detectChanges();
  }

  toggleDebugPanel() {
    console.log(`${this.debugPrefix} [${this.componentId}] Toggle debug panel triggered`);
    // This will be handled by the debug panel component itself
  }

  private logComponentState() {
    console.log(`${this.debugPrefix} [${this.componentId}] Component State:`, {
      title: this.title(),
      componentId: this.componentId,
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight
      }
    });
  }

  private getAngularVersion(): string {
    try {
      // This is a simple way to detect Angular version
      return 'Angular 17+ (Standalone Components)';
    } catch (error) {
      console.warn(`${this.debugPrefix} [${this.componentId}] Could not determine Angular version:`, error);
      return 'Unknown';
    }
  }

  // Debug method for manual testing
  debugComponent() {
    console.log(`${this.debugPrefix} [${this.componentId}] Manual debug triggered`);
    this.logComponentState();
    
    // Force change detection for debugging
    this.cdr.detectChanges();
    console.log(`${this.debugPrefix} [${this.componentId}] Change detection completed`);
  }
}
