import { Component, OnInit, OnDestroy, ChangeDetectorRef, AfterViewInit } from '@angular/core';
import { EmployeeService } from '../../services/employee.service';
import { Router } from '@angular/router';
import { Employee } from '../../models/employee.model';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntil, Subject, catchError, of, finalize } from 'rxjs';

@Component({
  selector: 'app-employee-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './employee-list.html',
  styleUrl: './employee-list.css'
})
export class EmployeeList implements OnInit, OnDestroy, AfterViewInit {
  employees: Employee[] = [];
  
  // Debug properties
  private debugPrefix = '[EmployeeList Component]';
  private componentId = Math.random().toString(36).substr(2, 9);
  private destroy$ = new Subject<void>();
  
  // State tracking
  isLoading = false;
  hasError = false;
  errorMessage = '';
  lastRefreshTime: Date | null = null;
  dataLoadCount = 0;
  showDebugInfo = false;

  constructor(
    private employeeService: EmployeeService, 
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {
    console.log(`${this.debugPrefix} [${this.componentId}] Constructor called`);
    console.log(`${this.debugPrefix} [${this.componentId}] Dependencies injected:`, {
      employeeService: !!this.employeeService,
      router: !!this.router,
      changeDetector: !!this.cdr
    });
  }

  ngOnInit() {
    console.log(`${this.debugPrefix} [${this.componentId}] ngOnInit called`);
    
    try {
      this.loadEmployees();
      console.log(`${this.debugPrefix} [${this.componentId}] Component initialized successfully`);
    } catch (error) {
      console.error(`${this.debugPrefix} [${this.componentId}] Error in ngOnInit:`, error);
      this.handleError('Component initialization failed', error);
    }
  }

  ngAfterViewInit() {
    console.log(`${this.debugPrefix} [${this.componentId}] ngAfterViewInit called`);
    this.requestChangeDetection();
    console.log(`${this.debugPrefix} [${this.componentId}] Initial change detection completed`);
  }

  ngOnDestroy() {
    console.log(`${this.debugPrefix} [${this.componentId}] ngOnDestroy called`);
    this.destroy$.next();
    this.destroy$.complete();
    console.log(`${this.debugPrefix} [${this.componentId}] Component destroyed, subscriptions cleaned up`);
  }

  loadEmployees() {
    console.log(`${this.debugPrefix} [${this.componentId}] Loading employees...`);
    
    this.isLoading = true;
    this.hasError = false;
    this.errorMessage = '';
    
    console.log(`${this.debugPrefix} [${this.componentId}] Loading state set to true`);
    
    this.employeeService.getEmployees()
      .pipe(
        takeUntil(this.destroy$),
        catchError(error => {
          console.error(`${this.debugPrefix} [${this.componentId}] Error loading employees:`, error);
          this.handleError('Failed to load employees', error);
          return of([]);
        }),
        finalize(() => {
          this.isLoading = false;
          console.log(`${this.debugPrefix} [${this.componentId}] Loading completed, state set to false`);
        })
      )
      .subscribe({
        next: (data) => {
          console.log(`${this.debugPrefix} [${this.componentId}] Employees data received:`, data);
          
          this.employees = data || [];
          this.dataLoadCount++;
          this.lastRefreshTime = new Date();
          
          console.log(`${this.debugPrefix} [${this.componentId}] Data processed:`, {
            employeeCount: this.employees.length,
            dataLoadCount: this.dataLoadCount,
            lastRefreshTime: this.lastRefreshTime,
            hasData: this.employees.length > 0
          });
          
          this.logEmployeeData();
          this.requestChangeDetection();
        },
        error: (error) => {
          console.error(`${this.debugPrefix} [${this.componentId}] Subscription error:`, error);
          this.handleError('Subscription error occurred', error);
        }
      });
  }

  editEmployee(id: number) {
    console.log(`${this.debugPrefix} [${this.componentId}] Edit employee requested, ID:`, id);
    
    if (!id || id <= 0) {
      console.warn(`${this.debugPrefix} [${this.componentId}] Invalid employee ID for edit:`, id);
      return;
    }
    
    try {
      console.log(`${this.debugPrefix} [${this.componentId}] Navigating to edit route: /edit/${id}`);
      this.router.navigate(['/edit', id]);
      console.log(`${this.debugPrefix} [${this.componentId}] Navigation initiated`);
    } catch (error) {
      console.error(`${this.debugPrefix} [${this.componentId}] Navigation error:`, error);
      this.handleError('Failed to navigate to edit page', error);
    }
  }

  deleteEmployee(id: number) {
    console.log(`${this.debugPrefix} [${this.componentId}] Delete employee requested, ID:`, id);
    
    if (!id || id <= 0) {
      console.warn(`${this.debugPrefix} [${this.componentId}] Invalid employee ID for deletion:`, id);
      return;
    }
    
    // Find employee before deletion for logging
    const employeeToDelete = this.employees.find(emp => emp.id === id);
    console.log(`${this.debugPrefix} [${this.componentId}] Employee to delete:`, employeeToDelete);
    
    try {
      this.employeeService.deleteEmployee(id).subscribe({
        next: (result) => {
          console.log(`${this.debugPrefix} [${this.componentId}] Employee deleted successfully:`, result);
          console.log(`${this.debugPrefix} [${this.componentId}] Reloading employee list...`);
          this.loadEmployees();
        },
        error: (error) => {
          console.error(`${this.debugPrefix} [${this.componentId}] Error deleting employee:`, error);
          this.handleError('Failed to delete employee', error);
        }
      });
    } catch (error) {
      console.error(`${this.debugPrefix} [${this.componentId}] Exception during delete operation:`, error);
      this.handleError('Exception during delete operation', error);
    }
  }

  refreshData() {
    console.log(`${this.debugPrefix} [${this.componentId}] Manual refresh requested`);
    this.loadEmployees();
  }

  private logEmployeeData() {
    if (this.employees.length === 0) {
      console.log(`${this.debugPrefix} [${this.componentId}] No employees found`);
      return;
    }
    
    console.log(`${this.debugPrefix} [${this.componentId}] Employee data summary:`, {
      totalCount: this.employees.length,
      employees: this.employees.map(emp => ({
        id: emp.id,
        name: emp.name,
        department: emp.department,
        email: emp.email,
        city: emp.city
      }))
    });
    
    // Log any employees with missing data
    const incompleteEmployees = this.employees.filter(emp => 
      !emp.name || !emp.department || !emp.email || !emp.city
    );
    
    if (incompleteEmployees.length > 0) {
      console.warn(`${this.debugPrefix} [${this.componentId}] Found employees with incomplete data:`, incompleteEmployees);
    }
  }

  private handleError(message: string, error: any) {
    console.error(`${this.debugPrefix} [${this.componentId}] ${message}:`, error);
    
    this.hasError = true;
    this.errorMessage = message;
    
    // Log additional error details
    if (error instanceof Error) {
      console.error(`${this.debugPrefix} [${this.componentId}] Error details:`, {
        name: error.name,
        message: error.message,
        stack: error.stack
      });
    } else if (error && typeof error === 'object') {
      console.error(`${this.debugPrefix} [${this.componentId}] Error object details:`, {
        keys: Object.keys(error),
        status: error.status,
        statusText: error.statusText,
        url: error.url
      });
    }
    
    // Force change detection to update UI
    this.requestChangeDetection();
  }

  // Debug methods for manual testing
  debugComponent() {
    console.log(`${this.debugPrefix} [${this.componentId}] Manual debug triggered`);
    
    console.log(`${this.debugPrefix} [${this.componentId}] Component State:`, {
      employeeCount: this.employees.length,
      isLoading: this.isLoading,
      hasError: this.hasError,
      errorMessage: this.errorMessage,
      lastRefreshTime: this.lastRefreshTime,
      dataLoadCount: this.dataLoadCount,
      componentId: this.componentId
    });
    
    this.logEmployeeData();
    
    // Force change detection
    this.requestChangeDetection();
    console.log(`${this.debugPrefix} [${this.componentId}] Change detection completed`);
  }

  clearErrors() {
    console.log(`${this.debugPrefix} [${this.componentId}] Clearing errors...`);
    this.hasError = false;
    this.errorMessage = '';
    this.requestChangeDetection();
    console.log(`${this.debugPrefix} [${this.componentId}] Errors cleared`);
  }

  // Utility methods for debugging
  getEmployeeById(id: number): Employee | undefined {
    const employee = this.employees.find(emp => emp.id === id);
    console.log(`${this.debugPrefix} [${this.componentId}] Looking up employee ID ${id}:`, employee);
    return employee;
  }

  getEmployeesByDepartment(department: string): Employee[] {
    const filtered = this.employees.filter(emp => emp.department === department);
    console.log(`${this.debugPrefix} [${this.componentId}] Employees in department '${department}':`, filtered);
    return filtered;
  }

  // Performance monitoring
  getDataLoadStats() {
    return {
      loadCount: this.dataLoadCount,
      lastRefresh: this.lastRefreshTime,
      hasData: this.employees.length > 0,
      errorCount: this.hasError ? 1 : 0
    };
  }

  // TrackBy function for ngFor optimization
  trackByEmployee(index: number, employee: Employee): number {
    return employee.id || index;
  }

  private requestChangeDetection(): void {
    Promise.resolve().then(() => this.cdr.detectChanges());
  }
}
