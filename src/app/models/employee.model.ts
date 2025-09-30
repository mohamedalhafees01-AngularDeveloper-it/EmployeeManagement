export interface Employee {
  id?: number;
  name: string;
  department: string;
  email: string;
  city: string;
}

// Debug utilities for Employee model
export class EmployeeDebugger {
  private static debugPrefix = '[Employee Model]';

  /**
   * Validates an employee object and returns validation results
   */
  static validateEmployee(employee: any): { isValid: boolean; errors: string[]; warnings: string[] } {
    const errors: string[] = [];
    const warnings: string[] = [];

    console.log(`${this.debugPrefix} Validating employee:`, employee);

    // Check if employee is an object
    if (!employee || typeof employee !== 'object') {
      errors.push('Employee must be an object');
      return { isValid: false, errors, warnings };
    }

    // Check required fields
    if (!employee.name || typeof employee.name !== 'string' || employee.name.trim().length === 0) {
      errors.push('Name is required and must be a non-empty string');
    } else if (employee.name.trim().length < 2) {
      errors.push('Name must be at least 2 characters long');
    } else if (employee.name.trim().length > 100) {
      warnings.push('Name is very long (over 100 characters)');
    }

    if (!employee.department || typeof employee.department !== 'string' || employee.department.trim().length === 0) {
      errors.push('Department is required and must be a non-empty string');
    } else if (employee.department.trim().length < 2) {
      errors.push('Department must be at least 2 characters long');
    }

    if (!employee.email || typeof employee.email !== 'string' || employee.email.trim().length === 0) {
      errors.push('Email is required and must be a non-empty string');
    } else if (!this.isValidEmail(employee.email)) {
      errors.push('Email must be in a valid format (e.g., user@domain.com)');
    }

    if (!employee.city || typeof employee.city !== 'string' || employee.city.trim().length === 0) {
      errors.push('City is required and must be a non-empty string');
    } else if (employee.city.trim().length < 2) {
      errors.push('City must be at least 2 characters long');
    }

    // Check ID if present
    if (employee.id !== undefined && employee.id !== null) {
      if (typeof employee.id !== 'number' || employee.id <= 0) {
        errors.push('ID must be a positive number if provided');
      }
    }

    // Check for extra properties
    const expectedProperties = ['id', 'name', 'department', 'email', 'city'];
    const extraProperties = Object.keys(employee).filter(key => !expectedProperties.includes(key));
    if (extraProperties.length > 0) {
      warnings.push(`Unexpected properties found: ${extraProperties.join(', ')}`);
    }

    const isValid = errors.length === 0;
    
    console.log(`${this.debugPrefix} Validation result:`, {
      isValid,
      errorCount: errors.length,
      warningCount: warnings.length,
      errors,
      warnings
    });

    return { isValid, errors, warnings };
  }

  /**
   * Sanitizes an employee object by trimming strings and removing extra properties
   */
  static sanitizeEmployee(employee: any): Employee {
    console.log(`${this.debugPrefix} Sanitizing employee:`, employee);

    if (!employee || typeof employee !== 'object') {
      console.warn(`${this.debugPrefix} Cannot sanitize invalid employee object`);
      return this.createEmptyEmployee();
    }

    const sanitized: Employee = {
      name: employee.name ? String(employee.name).trim() : '',
      department: employee.department ? String(employee.department).trim() : '',
      email: employee.email ? String(employee.email).trim().toLowerCase() : '',
      city: employee.city ? String(employee.city).trim() : ''
    };

    // Only add ID if it's valid
    if (employee.id !== undefined && employee.id !== null) {
      const id = Number(employee.id);
      if (!isNaN(id) && id > 0) {
        sanitized.id = id;
      }
    }

    console.log(`${this.debugPrefix} Sanitized employee:`, sanitized);
    return sanitized;
  }

  /**
   * Creates an empty employee object with default values
   */
  static createEmptyEmployee(): Employee {
    return {
      name: '',
      department: '',
      email: '',
      city: ''
    };
  }

  /**
   * Creates a sample employee for testing purposes
   */
  static createSampleEmployee(): Employee {
    return {
      id: 1,
      name: 'John Doe',
      department: 'Engineering',
      email: 'john.doe@company.com',
      city: 'New York'
    };
  }

  /**
   * Compares two employee objects and returns differences
   */
  static compareEmployees(emp1: Employee, emp2: Employee): { 
    hasChanges: boolean; 
    changes: { field: string; oldValue: any; newValue: any }[] 
  } {
    const changes: { field: string; oldValue: any; newValue: any }[] = [];
    const fields: (keyof Employee)[] = ['name', 'department', 'email', 'city'];

    fields.forEach(field => {
      if (emp1[field] !== emp2[field]) {
        changes.push({
          field,
          oldValue: emp1[field],
          newValue: emp2[field]
        });
      }
    });

    const hasChanges = changes.length > 0;
    
    console.log(`${this.debugPrefix} Employee comparison:`, {
      hasChanges,
      changeCount: changes.length,
      changes
    });

    return { hasChanges, changes };
  }

  /**
   * Validates email format
   */
  private static isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Logs employee data in a formatted way
   */
  static logEmployee(employee: Employee, label: string = 'Employee'): void {
    console.log(`${this.debugPrefix} ${label}:`, {
      id: employee.id || 'Not set',
      name: employee.name || 'Not set',
      department: employee.department || 'Not set',
      email: employee.email || 'Not set',
      city: employee.city || 'Not set',
      hasId: employee.id !== undefined && employee.id !== null,
      isComplete: !!(employee.name && employee.department && employee.email && employee.city)
    });
  }

  /**
   * Checks if an employee object is complete (has all required fields)
   */
  static isEmployeeComplete(employee: Employee): boolean {
    return !!(employee.name && employee.department && employee.email && employee.city);
  }

  /**
   * Gets employee statistics for debugging
   */
  static getEmployeeStats(employees: Employee[]): {
    total: number;
    complete: number;
    incomplete: number;
    withId: number;
    withoutId: number;
    departments: string[];
    cities: string[];
  } {
    const stats = {
      total: employees.length,
      complete: 0,
      incomplete: 0,
      withId: 0,
      withoutId: 0,
      departments: [] as string[],
      cities: [] as string[]
    };

    const departments = new Set<string>();
    const cities = new Set<string>();

    employees.forEach(emp => {
      if (this.isEmployeeComplete(emp)) {
        stats.complete++;
      } else {
        stats.incomplete++;
      }

      if (emp.id !== undefined && emp.id !== null) {
        stats.withId++;
      } else {
        stats.withoutId++;
      }

      if (emp.department) departments.add(emp.department);
      if (emp.city) cities.add(emp.city);
    });

    stats.departments = Array.from(departments);
    stats.cities = Array.from(cities);

    console.log(`${this.debugPrefix} Employee statistics:`, stats);
    return stats;
  }
}

// Type guard function
export function isEmployee(obj: any): obj is Employee {
  return EmployeeDebugger.validateEmployee(obj).isValid;
}

// Utility type for partial employee updates
export type PartialEmployee = Partial<Employee>;

// Utility type for employee creation (without ID)
export type CreateEmployee = Omit<Employee, 'id'>;