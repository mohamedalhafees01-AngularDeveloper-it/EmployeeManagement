import { HttpClient, HttpErrorResponse, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, Inject } from '@angular/core';
import { Employee } from '../models/employee.model';
import { Observable, throwError, of, catchError, tap, finalize, timeout, retry, map } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class EmployeeService {
  private apiUrl = environment.apiUrl; // Configured from environment
  private debugPrefix = '[EmployeeService]';
  private serviceId = Math.random().toString(36).substr(2, 9);
  private useLocalJson = (environment as any).useLocalJson ?? false;
  private localJsonUrl = (environment as any).localJsonUrl ?? 'employees.json';
  private localStorageKey = 'employee_management_employees';
  
  // Request tracking
  private requestCount = 0;
  private activeRequests = new Set<string>();
  private requestHistory: Array<{
    id: string;
    method: string;
    url: string;
    timestamp: Date;
    duration?: number;
    success?: boolean;
    error?: any;
  }> = [];

  constructor(private http: HttpClient) {
    console.log(`${this.debugPrefix} [${this.serviceId}] Service initialized`);
    console.log(`${this.debugPrefix} [${this.serviceId}] API URL:`, this.apiUrl);
    console.log(`${this.debugPrefix} [${this.serviceId}] HTTP Client available:`, !!this.http);
    
    // Log environment info
    this.logEnvironmentInfo();
  }

  getEmployees(): Observable<Employee[]> {
    const requestId = this.generateRequestId('GET', '/employees');
    console.log(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Getting all employees`);
    
    this.trackRequest(requestId, 'GET', '/employees');
    const startTime = Date.now();
    
    if (this.useLocalJson) {
      const cached = this.readEmployeesFromLocalStorage();
      if (cached) {
        return of(cached).pipe(
          tap(response => {
            const duration = Date.now() - startTime;
            console.log(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Returned ${response?.length || 0} employees from localStorage in ${duration}ms`);
            this.logResponse(requestId, response, duration, true);
          }),
          finalize(() => this.completeRequest(requestId))
        );
      }

      // Seed localStorage from the JSON file once, then return
      return this.http.get<Employee[]>(this.localJsonUrl)
        .pipe(
          timeout(30000),
          retry({ count: 2, delay: 1000 }),
          tap(response => {
            this.writeEmployeesToLocalStorage(response || []);
            const duration = Date.now() - startTime;
            console.log(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Seeded localStorage with ${response?.length || 0} employees in ${duration}ms`);
            this.logResponse(requestId, response, duration, true);
          }),
          catchError(error => {
            const duration = Date.now() - startTime;
            console.error(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Error getting employees after ${duration}ms:`, error);
            this.logResponse(requestId, null, duration, false, error);
            return this.handleError('Failed to get employees', error);
          }),
          finalize(() => {
            this.completeRequest(requestId);
          })
        );
    }

    const url = this.apiUrl;
    return this.http.get<Employee[]>(url)
      .pipe(
        timeout(30000), // 30 second timeout
        retry({ count: 2, delay: 1000 }), // Retry failed requests
        tap(response => {
          const duration = Date.now() - startTime;
          console.log(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Successfully retrieved ${response?.length || 0} employees in ${duration}ms`);
          this.logResponse(requestId, response, duration, true);
        }),
        catchError(error => {
          const duration = Date.now() - startTime;
          console.error(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Error getting employees after ${duration}ms:`, error);
          this.logResponse(requestId, null, duration, false, error);
          return this.handleError('Failed to get employees', error);
        }),
        finalize(() => {
          this.completeRequest(requestId);
        })
      );
  }

  addEmployee(employee: Employee): Observable<Employee> {
    const requestId = this.generateRequestId('POST', '/employees');
    console.log(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Adding new employee:`, employee);
    
    this.trackRequest(requestId, 'POST', '/employees');
    const startTime = Date.now();
    
    // Validate employee data
    const validationResult = this.validateEmployee(employee);
    if (!validationResult.isValid) {
      console.error(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Employee validation failed:`, validationResult.errors);
      return throwError(() => new Error(`Employee validation failed: ${validationResult.errors.join(', ')}`));
    }
    
    if (this.useLocalJson) {
      // Write to localStorage as a dev fallback
      const employees = this.readEmployeesFromLocalStorage() || [];
      const newId = this.generateNextId(employees);
      const newEmployee: Employee = { ...employee, id: newId };
      const updated = [...employees, newEmployee];
      this.writeEmployeesToLocalStorage(updated);

      const duration = Date.now() - startTime;
      console.log(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Employee added locally in ${duration}ms:`, newEmployee);
      this.logResponse(requestId, newEmployee, duration, true);
      return of(newEmployee).pipe(finalize(() => this.completeRequest(requestId)));
    }

    const headers = new HttpHeaders({ 'Content-Type': 'application/json' });
    
    return this.http.post<Employee>(this.apiUrl, employee, { headers })
      .pipe(
        timeout(30000),
        tap(response => {
          const duration = Date.now() - startTime;
          console.log(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Employee added successfully in ${duration}ms:`, response);
          this.logResponse(requestId, response, duration, true);
        }),
        catchError(error => {
          const duration = Date.now() - startTime;
          console.error(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Error adding employee after ${duration}ms:`, error);
          this.logResponse(requestId, null, duration, false, error);
          return this.handleError('Failed to add employee', error);
        }),
        finalize(() => {
          this.completeRequest(requestId);
        })
      );
  }

  updateEmployee(id: number, employee: Employee): Observable<Employee> {
    const requestId = this.generateRequestId('PUT', `/employees/${id}`);
    console.log(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Updating employee ${id}:`, employee);
    
    this.trackRequest(requestId, 'PUT', `/employees/${id}`);
    const startTime = Date.now();
    
    // Validate employee data
    const validationResult = this.validateEmployee(employee);
    if (!validationResult.isValid) {
      console.error(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Employee validation failed:`, validationResult.errors);
      return throwError(() => new Error(`Employee validation failed: ${validationResult.errors.join(', ')}`));
    }
    
    if (!id || id <= 0) {
      console.error(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Invalid employee ID:`, id);
      return throwError(() => new Error('Invalid employee ID'));
    }
    
    const headers = new HttpHeaders({ 'Content-Type': 'application/json' });
    
    if (this.useLocalJson) {
      const employees = this.readEmployeesFromLocalStorage() || [];
      let index = employees.findIndex(e => e.id === id);
      if (index === -1) {
        // Try to seed from JSON if localStorage empty or missing this id
        return this.http.get<Employee[]>(this.localJsonUrl).pipe(
          timeout(10000),
          map((seed: Employee[]) => {
            const seeded = this.mergeSeedWithLocal(seed, employees);
            index = seeded.findIndex(e => e.id === id);
            let updatedEmployee: Employee;
            if (index === -1) {
              // Upsert: create record if not found
              updatedEmployee = { ...employee, id };
              seeded.push(updatedEmployee);
            } else {
              updatedEmployee = { ...seeded[index], ...employee, id };
              seeded[index] = updatedEmployee;
            }
            this.writeEmployeesToLocalStorage(seeded);
            return updatedEmployee;
          }),
          tap(updatedEmployee => {
            const duration = Date.now() - startTime;
            console.log(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Employee upserted locally after seeding in ${duration}ms:`, updatedEmployee);
            this.logResponse(requestId, updatedEmployee, duration, true);
          }),
          catchError(error => {
            const duration = Date.now() - startTime;
            console.error(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Error updating employee after seeding attempt:`, error);
            this.logResponse(requestId, null, duration, false, error);
            return this.handleError('Failed to update employee', error);
          }),
          finalize(() => this.completeRequest(requestId))
        );
      }
      const updatedEmployee: Employee = { ...employees[index], ...employee, id };
      employees[index] = updatedEmployee;
      this.writeEmployeesToLocalStorage(employees);

      const duration = Date.now() - startTime;
      console.log(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Employee updated locally in ${duration}ms:`, updatedEmployee);
      this.logResponse(requestId, updatedEmployee, duration, true);
      return of(updatedEmployee).pipe(finalize(() => this.completeRequest(requestId)));
    }

    return this.http.put<Employee>(`${this.apiUrl}/${id}`, employee, { headers })
      .pipe(
        timeout(30000),
        tap(response => {
          const duration = Date.now() - startTime;
          console.log(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Employee updated successfully in ${duration}ms:`, response);
          this.logResponse(requestId, response, duration, true);
        }),
        catchError(error => {
          const duration = Date.now() - startTime;
          console.error(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Error updating employee after ${duration}ms:`, error);
          this.logResponse(requestId, null, duration, false, error);
          return this.handleError('Failed to update employee', error);
        }),
        finalize(() => {
          this.completeRequest(requestId);
        })
      );
  }

  deleteEmployee(id: number): Observable<any> {
    const requestId = this.generateRequestId('DELETE', `/employees/${id}`);
    console.log(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Deleting employee ${id}`);
    
    this.trackRequest(requestId, 'DELETE', `/employees/${id}`);
    const startTime = Date.now();
    
    if (!id || id <= 0) {
      console.error(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Invalid employee ID for deletion:`, id);
      return throwError(() => new Error('Invalid employee ID for deletion'));
    }
    
    if (this.useLocalJson) {
      const employees = this.readEmployeesFromLocalStorage() || [];
      const updated = employees.filter(e => e.id !== id);
      this.writeEmployeesToLocalStorage(updated);

      const duration = Date.now() - startTime;
      console.log(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Employee deleted locally in ${duration}ms:`, { id });
      this.logResponse(requestId, { id }, duration, true);
      return of({ success: true }).pipe(finalize(() => this.completeRequest(requestId)));
    }

    return this.http.delete(`${this.apiUrl}/${id}`)
      .pipe(
        timeout(30000),
        tap(response => {
          const duration = Date.now() - startTime;
          console.log(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Employee deleted successfully in ${duration}ms:`, response);
          this.logResponse(requestId, response, duration, true);
        }),
        catchError(error => {
          const duration = Date.now() - startTime;
          console.error(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Error deleting employee after ${duration}ms:`, error);
          this.logResponse(requestId, null, duration, false, error);
          return this.handleError('Failed to delete employee', error);
        }),
        finalize(() => {
          this.completeRequest(requestId);
        })
      );
  }

  getEmployeeById(id: number): Observable<Employee> {
    const requestId = this.generateRequestId('GET', `/employees/${id}`);
    console.log(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Getting employee by ID: ${id}`);
    
    this.trackRequest(requestId, 'GET', `/employees/${id}`);
    const startTime = Date.now();
    
    if (!id || id <= 0) {
      console.error(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Invalid employee ID:`, id);
      return throwError(() => new Error('Invalid employee ID'));
    }
    
    if (this.useLocalJson) {
      const employees = this.readEmployeesFromLocalStorage();
      if (employees) {
        const found = employees.find(emp => emp.id === id) as Employee;
        const duration = Date.now() - startTime;
        console.log(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Employee retrieved from localStorage in ${duration}ms:`, found);
        this.logResponse(requestId, found, duration, true);
        return of(found).pipe(finalize(() => this.completeRequest(requestId)));
      }

      // Fallback: seed then lookup
      return this.http.get<Employee[]>(this.localJsonUrl)
        .pipe(
          timeout(30000),
          retry({ count: 1, delay: 1000 }),
          map((emps: Employee[]) => {
            this.writeEmployeesToLocalStorage(emps || []);
            return emps.find(emp => emp.id === id) as Employee;
          }),
          tap(response => {
            const duration = Date.now() - startTime;
            console.log(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Employee retrieved after seeding in ${duration}ms:`, response);
            this.logResponse(requestId, response, duration, true);
          }),
          catchError(error => {
            const duration = Date.now() - startTime;
            console.error(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Error getting employee after ${duration}ms:`, error);
            this.logResponse(requestId, null, duration, false, error);
            return this.handleError('Failed to get employee', error);
          }),
          finalize(() => {
            this.completeRequest(requestId);
          })
        );
    }

    return this.http.get<Employee>(`${this.apiUrl}/${id}`)
      .pipe(
        timeout(30000),
        retry({ count: 1, delay: 1000 }),
        tap(response => {
          const duration = Date.now() - startTime;
          console.log(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Employee retrieved successfully in ${duration}ms:`, response);
          this.logResponse(requestId, response, duration, true);
        }),
        catchError(error => {
          const duration = Date.now() - startTime;
          console.error(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Error getting employee after ${duration}ms:`, error);
          this.logResponse(requestId, null, duration, false, error);
          return this.handleError('Failed to get employee', error);
        }),
        finalize(() => {
          this.completeRequest(requestId);
        })
      );
  }

  // Debug and utility methods
  private generateRequestId(method: string, endpoint: string): string {
    this.requestCount++;
    return `${method}_${endpoint.replace(/[^a-zA-Z0-9]/g, '_')}_${this.requestCount}`;
  }

  private trackRequest(requestId: string, method: string, endpoint: string) {
    this.activeRequests.add(requestId);
    console.log(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Request started - ${method} ${endpoint}`);
    console.log(`${this.debugPrefix} [${this.serviceId}] Active requests: ${this.activeRequests.size}`);
  }

  private completeRequest(requestId: string) {
    this.activeRequests.delete(requestId);
    console.log(`${this.debugPrefix} [${this.serviceId}] [${requestId}] Request completed`);
    console.log(`${this.debugPrefix} [${this.serviceId}] Active requests: ${this.activeRequests.size}`);
  }

  private logResponse(requestId: string, response: any, duration: number, success: boolean, error?: any) {
    const logEntry = {
      id: requestId,
      method: requestId.split('_')[0],
      url: requestId.split('_').slice(1, -1).join('_'),
      timestamp: new Date(),
      duration,
      success,
      error: error ? this.sanitizeError(error) : undefined
    };
    
    this.requestHistory.push(logEntry);
    
    // Keep only last 100 requests
    if (this.requestHistory.length > 100) {
      this.requestHistory = this.requestHistory.slice(-100);
    }
  }

  private sanitizeError(error: any): any {
    if (error instanceof HttpErrorResponse) {
      return {
        type: 'HttpErrorResponse',
        status: error.status,
        statusText: error.statusText,
        url: error.url,
        message: error.message,
        error: error.error
      };
    } else if (error instanceof Error) {
      return {
        type: 'Error',
        name: error.name,
        message: error.message,
        stack: error.stack
      };
    }
    return error;
  }

  private validateEmployee(employee: Employee): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    
    if (!employee.name || employee.name.trim().length < 2) {
      errors.push('Name must be at least 2 characters long');
    }
    
    if (!employee.department || employee.department.trim().length < 2) {
      errors.push('Department must be at least 2 characters long');
    }
    
    if (!employee.email || !this.isValidEmail(employee.email)) {
      errors.push('Valid email is required');
    }
    
    if (!employee.city || employee.city.trim().length < 2) {
      errors.push('City must be at least 2 characters long');
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }

  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  private mergeSeedWithLocal(seed: Employee[], local: Employee[]): Employee[] {
    const byId = new Map<number, Employee>();
    for (const e of seed || []) {
      if (e && typeof e.id === 'number') byId.set(e.id, e);
    }
    for (const e of local || []) {
      if (e && typeof e.id === 'number') byId.set(e.id, e);
    }
    return Array.from(byId.values()).sort((a, b) => (a.id || 0) - (b.id || 0));
  }

  // Local storage helpers for dev/local JSON mode
  private readEmployeesFromLocalStorage(): Employee[] | null {
    try {
      const raw = localStorage.getItem(this.localStorageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Employee[];
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  private writeEmployeesToLocalStorage(employees: Employee[]): void {
    try {
      localStorage.setItem(this.localStorageKey, JSON.stringify(employees));
    } catch (e) {
      console.warn(`${this.debugPrefix} [${this.serviceId}] Failed to write employees to localStorage`, e);
    }
  }

  private generateNextId(employees: Employee[]): number {
    const maxId = employees.reduce((max, e) => Math.max(max, e.id || 0), 0);
    return maxId + 1;
  }

  private handleError(operation: string, error: any): Observable<never> {
    console.error(`${this.debugPrefix} [${this.serviceId}] ${operation}:`, error);
    
    let errorMessage = 'An error occurred';
    
    if (error instanceof HttpErrorResponse) {
      switch (error.status) {
        case 0:
          errorMessage = 'Network error - please check your connection';
          break;
        case 400:
          errorMessage = 'Bad request - invalid data provided';
          break;
        case 401:
          errorMessage = 'Unauthorized - please log in again';
          break;
        case 403:
          errorMessage = 'Forbidden - you do not have permission';
          break;
        case 404:
          errorMessage = 'Resource not found';
          break;
        case 500:
          errorMessage = 'Server error - please try again later';
          break;
        default:
          errorMessage = `HTTP error ${error.status}: ${error.statusText}`;
      }
    } else if (error instanceof Error) {
      errorMessage = error.message;
    }
    
    return throwError(() => new Error(errorMessage));
  }

  private logEnvironmentInfo() {
    try {
      console.log(`${this.debugPrefix} [${this.serviceId}] Environment info:`, {
        production: environment?.production || 'unknown',
        apiUrl: this.apiUrl || 'not configured',
        userAgent: navigator.userAgent,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.warn(`${this.debugPrefix} [${this.serviceId}] Could not log environment info:`, error);
    }
  }

  // Public debug methods
  getServiceStats() {
    return {
      serviceId: this.serviceId,
      totalRequests: this.requestCount,
      activeRequests: this.activeRequests.size,
      requestHistory: this.requestHistory.length,
      lastRequest: this.requestHistory[this.requestHistory.length - 1]
    };
  }

  getRequestHistory() {
    return [...this.requestHistory];
  }

  clearRequestHistory() {
    console.log(`${this.debugPrefix} [${this.serviceId}] Clearing request history`);
    this.requestHistory = [];
    this.requestCount = 0;
  }

  debugService() {
    console.log(`${this.debugPrefix} [${this.serviceId}] Service debug info:`, this.getServiceStats());
    console.log(`${this.debugPrefix} [${this.serviceId}] Active requests:`, Array.from(this.activeRequests));
    console.log(`${this.debugPrefix} [${this.serviceId}] Recent requests:`, this.requestHistory.slice(-5));
  }

  // Mock data for testing (when API is not available)
  getMockEmployees(): Observable<Employee[]> {
    console.log(`${this.debugPrefix} [${this.serviceId}] Returning mock employee data`);
    
    const mockEmployees: Employee[] = [
      { id: 1, name: 'John Doe', department: 'Engineering', email: 'john.doe@company.com', city: 'New York' },
      { id: 2, name: 'Jane Smith', department: 'Marketing', email: 'jane.smith@company.com', city: 'Los Angeles' },
      { id: 3, name: 'Bob Johnson', department: 'Sales', email: 'bob.johnson@company.com', city: 'Chicago' }
    ];
    
    return of(mockEmployees);
  }
}
