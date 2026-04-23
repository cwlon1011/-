/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface MenuItem {
  dishName: string;
  category?: string;
  dayOfWeek: string; // "Monday", etc.
  mealType: string; // "Lunch", etc.
  date?: string; // YYYY-MM-DD
}

export interface WeeklyMenu {
  id?: string;
  weekId: string; // YYYY-WW
  startDate: string;
  endDate: string;
  items: MenuItem[];
  createdAt: any; // Firestore Timestamp
  createdBy: string;
  creatorName?: string;
  imageUrl?: string;
}

export interface DishFrequency {
  name: string;
  count: number;
}
