import { NgClass } from '@angular/common';
import { Component, computed, effect, inject, signal, ViewEncapsulation } from '@angular/core';
import { form, FormField, minLength, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatListModule, MatSelectionListChange } from '@angular/material/list';

import { FaviconPipe } from '../../pipes/favicon.pipe';
import { HostnamePipe } from '../../pipes/hostname.pipe';
import { TranslatePipe } from '../../pipes/translate.pipe';
import type { Tabs } from '../../utils/models';
import { ChipComponent } from '../chip/chip.component';

/**
 * Map Chrome group IDs to their shared styles.
 */
type GroupClasses = Map<number, string[]>;

/**
 * Form for selecting new tabs to add to existing or new group.
 */
interface TabSelectorModel {
  search: string;
  list: Tabs;
}

/**
 * @description
 *
 * Dialog for selecting specified tabs.
 */
@Component({
  selector: 'nc-tabs-selector',
  templateUrl: './tabs-selector.component.html',
  styleUrl: './tabs-selector.component.scss',
  encapsulation: ViewEncapsulation.None,
  imports: [
    FormField,
    ChipComponent,
    FaviconPipe,
    HostnamePipe,
    MatButtonModule,
    MatCheckboxModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatListModule,
    NgClass,
    TranslatePipe,
  ],
})
export class TabsSelectorComponent {
  readonly #dialogRef = inject<MatDialogRef<TabsSelectorComponent, Tabs>>(MatDialogRef);

  readonly #tabs = inject<Tabs>(MAT_DIALOG_DATA);
  readonly tabs = signal<Tabs>(this.#tabs);

  readonly tabSelectorModel = signal<TabSelectorModel>({
    search: '',
    list: this.tabs().filter((tab) => tab.active),
  });

  /**
   * Root group form.
   */
  readonly tabSelectorForm = form(this.tabSelectorModel, (schema) => {
    required(schema.list);
    minLength(schema.list, 1);
  });

  readonly filteredTabs = computed(() => {
    const query = this.tabSelectorForm.search().value().trim().toLowerCase();
    if (!query) {
      return this.tabs();
    }

    return this.tabs().filter(
      (tab) => tab.title?.toLowerCase().includes(query) || tab.url?.toLowerCase().includes(query)
    );
  });

  readonly selectedTabs = computed(() => new Set(this.tabSelectorForm.list().value()));
  private readonly selectedCount = computed(
    () => this.filteredTabs().filter((tab) => this.selectedTabs().has(tab)).length
  );

  readonly allSelected = computed(
    () => this.selectedCount() > 0 && this.selectedCount() === this.filteredTabs().length
  );
  readonly someSelected = computed(() => this.selectedCount() > 0 && !this.allSelected());

  readonly groupClasses = signal<GroupClasses>(new Map());

  constructor() {
    effect(async () => {
      const groupClasses: GroupClasses = new Map();
      for (const { groupId } of this.tabs()) {
        if (groupId > -1 && !groupClasses.has(groupId)) {
          const group = await chrome.tabGroups.get(groupId);
          if (group) {
            groupClasses.set(groupId, ['tab-group', `group-color-${group.color}`]);
          }
        }
      }
      this.groupClasses.set(groupClasses);
    });
  }

  onSelectionChange({ source }: MatSelectionListChange) {
    this.setVisibleSelection(source.selectedOptions.selected.map((option) => option.value));
  }

  /**
   * Keep hidden selections and preserve the original tab order when saving.
   */
  setVisibleSelection(selection: Tabs) {
    const visible = new Set(this.filteredTabs());
    const selected = new Set(selection);
    const previous = this.selectedTabs();
    const list = this.tabs().filter((tab) => (visible.has(tab) ? selected.has(tab) : previous.has(tab)));
    this.tabSelectorForm.list().value.set(list);
  }

  /**
   * Handles form submit.
   */
  save(event: Event) {
    event.preventDefault();

    this.#dialogRef.close(this.tabSelectorModel().list);
  }
}
