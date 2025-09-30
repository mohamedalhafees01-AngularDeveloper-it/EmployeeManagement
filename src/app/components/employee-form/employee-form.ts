import { Component, OnInit, OnDestroy, ChangeDetectorRef, AfterViewInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, AbstractControl, ReactiveFormsModule } from '@angular/forms';
import { EmployeeService } from '../../services/employee.service';
import { ActivatedRoute, Router } from '@angular/router';
import { Employee } from '../../models/employee.model';
import { takeUntil, Subject } from 'rxjs';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-employee-form',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule],
  templateUrl: './employee-form.html',
  styleUrl: './employee-form.css'
})
export class EmployeeForm implements OnInit, OnDestroy, AfterViewInit {
  employeeForm!: FormGroup;
  id!: number;
  isEditMode = false;
  isLoading = false;
  showDebugInfo = false;
  
  // Debug properties
  private debugPrefix = '[EmployeeForm Component]';
  private componentId = Math.random().toString(36).substr(2, 9);
  private destroy$ = new Subject<void>();
  private formChangeCount = 0;

  constructor(
    private fb: FormBuilder,
    private empService: EmployeeService,
    private router: Router,
    private route: ActivatedRoute,
    private cdr: ChangeDetectorRef
  ) {
    console.log(`${this.debugPrefix} [${this.componentId}] Constructor called`);
    console.log(`${this.debugPrefix} [${this.componentId}] Dependencies injected:`, {
      formBuilder: !!this.fb,
      employeeService: !!this.empService,
      router: !!this.router,
      route: !!this.route,
      changeDetector: !!this.cdr
    });
  }

  ngOnInit() {
    console.log(`${this.debugPrefix} [${this.componentId}] ngOnInit called`);
    
    try {
      this.initializeForm();
      this.setupRouteParams();
      this.setupFormSubscriptions();
      
      console.log(`${this.debugPrefix} [${this.componentId}] Form initialized successfully`);
      this.logFormState();
    } catch (error) {
      console.error(`${this.debugPrefix} [${this.componentId}] Error in ngOnInit:`, error);
      this.handleError('Form initialization failed', error);
    }
  }

  ngAfterViewInit() {
    console.log(`${this.debugPrefix} [${this.componentId}] ngAfterViewInit called`);
    this.cdr.detectChanges();
    console.log(`${this.debugPrefix} [${this.componentId}] Initial change detection completed`);
  }

  ngOnDestroy() {
    console.log(`${this.debugPrefix} [${this.componentId}] ngOnDestroy called`);
    this.destroy$.next();
    this.destroy$.complete();
    console.log(`${this.debugPrefix} [${this.componentId}] Component destroyed, subscriptions cleaned up`);
  }

  private initializeForm() {
    console.log(`${this.debugPrefix} [${this.componentId}] Initializing form...`);
    
    this.employeeForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2)]],
      department: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      city: ['', [Validators.required, Validators.minLength(2)]],
    });

    console.log(`${this.debugPrefix} [${this.componentId}] Form controls created:`, Object.keys(this.employeeForm.controls));
  }

  private setupRouteParams() {
    console.log(`${this.debugPrefix} [${this.componentId}] Setting up route parameters...`);
    
    const rawId = this.route.snapshot.paramMap.get('id');
    this.id = rawId !== null ? Number(rawId) : NaN;
    this.isEditMode = Number.isFinite(this.id) && this.id > 0;
    
    console.log(`${this.debugPrefix} [${this.componentId}] Route params:`, {
      id: this.id,
      isEditMode: this.isEditMode,
      params: this.route.snapshot.params
    });

    if (this.isEditMode) {
      this.loadEmployeeForEdit();
    } else if (rawId !== null) {
      console.warn(`${this.debugPrefix} [${this.componentId}] Invalid route id param, cannot edit:`, rawId);
      this.handleError('Invalid employee id in route', new Error('Invalid id'));
    }
  }

  private setupFormSubscriptions() {
    console.log(`${this.debugPrefix} [${this.componentId}] Setting up form subscriptions...`);
    
    // Monitor form value changes
    this.employeeForm.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(value => {
        this.formChangeCount++;
        console.log(`${this.debugPrefix} [${this.componentId}] Form value changed (${this.formChangeCount}):`, value);
        this.logFormValidationState();
      });

    // Monitor form status changes
    this.employeeForm.statusChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(status => {
        console.log(`${this.debugPrefix} [${this.componentId}] Form status changed:`, status);
        this.logFormValidationState();
      });
  }

  private loadEmployeeForEdit() {
    console.log(`${this.debugPrefix} [${this.componentId}] Loading employee for edit, ID:`, this.id);
    
    this.empService.getEmployeeById(this.id).subscribe({
      next: (data) => {
        if (!data) {
          console.warn(`${this.debugPrefix} [${this.componentId}] Employee not found for id:`, this.id);
          this.handleError('Employee not found', new Error('Not Found'));
          this.router.navigate(['/']);
          return;
        }
        console.log(`${this.debugPrefix} [${this.componentId}] Employee data loaded:`, data);
        this.employeeForm.patchValue(data);
        console.log(`${this.debugPrefix} [${this.componentId}] Form patched with employee data`);
        this.logFormState();
      },
      error: (error) => {
        console.error(`${this.debugPrefix} [${this.componentId}] Error loading employee:`, error);
        this.handleError('Failed to load employee data', error);
        this.router.navigate(['/']);
      }
    });
  }

  onSubmit() {
    console.log(`${this.debugPrefix} [${this.componentId}] Form submission attempted`);
    
    if (this.employeeForm.valid) {
      console.log(`${this.debugPrefix} [${this.componentId}] Form is valid, submitting...`);
      console.log(`${this.debugPrefix} [${this.componentId}] Form values:`, this.employeeForm.value);
      
      const formData = this.employeeForm.value;
      const operation = this.isEditMode ? 'update' : 'create';
      
      console.log(`${this.debugPrefix} [${this.componentId}] Performing ${operation} operation`);
      
      if (this.isEditMode) {
        this.updateEmployee(formData);
      } else {
        this.createEmployee(formData);
      }
    } else {
      console.warn(`${this.debugPrefix} [${this.componentId}] Form is invalid, cannot submit`);
      this.logFormValidationState();
      this.markFormGroupTouched();
    }
  }

  private createEmployee(employeeData: Employee) {
    console.log(`${this.debugPrefix} [${this.componentId}] Creating new employee:`, employeeData);
    
    this.empService.addEmployee(employeeData).subscribe({
      next: (result) => {
        console.log(`${this.debugPrefix} [${this.componentId}] Employee created successfully:`, result);
        this.router.navigate(['/']);
      },
      error: (error) => {
        console.error(`${this.debugPrefix} [${this.componentId}] Error creating employee:`, error);
        this.handleError('Failed to create employee', error);
      }
    });
  }

  private updateEmployee(employeeData: Employee) {
    console.log(`${this.debugPrefix} [${this.componentId}] Updating employee ${this.id}:`, employeeData);
    
    this.empService.updateEmployee(this.id, employeeData).subscribe({
      next: (result) => {
        console.log(`${this.debugPrefix} [${this.componentId}] Employee updated successfully:`, result);
        this.router.navigate(['/']);
      },
      error: (error) => {
        console.error(`${this.debugPrefix} [${this.componentId}] Error updating employee:`, error);
        this.handleError('Failed to update employee', error);
      }
    });
  }

  private markFormGroupTouched() {
    Object.keys(this.employeeForm.controls).forEach(key => {
      const control = this.employeeForm.get(key);
      control?.markAsTouched();
    });
    console.log(`${this.debugPrefix} [${this.componentId}] All form controls marked as touched`);
  }

  private logFormState() {
    console.log(`${this.debugPrefix} [${this.componentId}] Form State:`, {
      valid: this.employeeForm.valid,
      invalid: this.employeeForm.invalid,
      pristine: this.employeeForm.pristine,
      dirty: this.employeeForm.dirty,
      touched: this.employeeForm.touched,
      untouched: this.employeeForm.untouched,
      value: this.employeeForm.value,
      errors: this.employeeForm.errors
    });
  }

  private logFormValidationState() {
    const validationState: any = {};
    
    Object.keys(this.employeeForm.controls).forEach(key => {
      const control = this.employeeForm.get(key);
      if (control) {
        validationState[key] = {
          valid: control.valid,
          invalid: control.invalid,
          errors: control.errors,
          touched: control.touched,
          dirty: control.dirty,
          value: control.value
        };
      }
    });
    
    console.log(`${this.debugPrefix} [${this.componentId}] Form Validation State:`, validationState);
  }

  private handleError(message: string, error: any) {
    console.error(`${this.debugPrefix} [${this.componentId}] ${message}:`, error);
    
    // Log additional error details
    if (error instanceof Error) {
      console.error(`${this.debugPrefix} [${this.componentId}] Error details:`, {
        name: error.name,
        message: error.message,
        stack: error.stack
      });
    }
    
    // In a real app, you might want to show a user-friendly error message
    // this.showErrorMessage(message);
  }

  // Debug methods for manual testing
  debugForm() {
    console.log(`${this.debugPrefix} [${this.componentId}] Manual form debug triggered`);
    this.logFormState();
    this.logFormValidationState();
    
    // Force change detection
    this.cdr.detectChanges();
    console.log(`${this.debugPrefix} [${this.componentId}] Change detection completed`);
  }

  resetForm() {
    console.log(`${this.debugPrefix} [${this.componentId}] Resetting form...`);
    this.employeeForm.reset();
    this.formChangeCount = 0;
    console.log(`${this.debugPrefix} [${this.componentId}] Form reset completed`);
  }

  // Getter for easy access to form controls in template
  get nameControl(): AbstractControl | null {
    return this.employeeForm.get('name');
  }

  get departmentControl(): AbstractControl | null {
    return this.employeeForm.get('department');
  }

  get emailControl(): AbstractControl | null {
    return this.employeeForm.get('email');
  }

  get cityControl(): AbstractControl | null {
    return this.employeeForm.get('city');
  }

  // Navigation method
  goBack() {
    console.log(`${this.debugPrefix} [${this.componentId}] Navigating back...`);
    this.router.navigate(['/']);
  }
}