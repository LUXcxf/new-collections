import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { getBrowserApi, getBrowserTabsMock } from '@mocks';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TabsSelectorComponent } from './tabs-selector.component';

describe('TabsSelectorComponent', () => {
  const tabs = getBrowserTabsMock().slice(1);
  tabs[2].active = true;
  let fixture: ComponentFixture<TabsSelectorComponent>;
  let root: HTMLElement;
  let selectAll: HTMLInputElement;
  const close = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('chrome', getBrowserApi(tabs));
    close.mockClear();
    TestBed.configureTestingModule({
      imports: [TabsSelectorComponent],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: tabs },
        { provide: MatDialogRef, useValue: { close } },
      ],
    });
    fixture = TestBed.createComponent(TabsSelectorComponent);
    fixture.detectChanges();
    root = fixture.nativeElement;
    selectAll = root.querySelector('[data-testid=tab-selector-select-all] input');
  });

  afterEach(() => vi.unstubAllGlobals());

  async function search(query: string) {
    const input = root.querySelector<HTMLInputElement>('[data-testid=tab-selector-search]');
    input.value = query;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  const options = () => Array.from(root.querySelectorAll<HTMLElement>('mat-list-option'));

  it('filters by title or URL and restores the list when cleared', async () => {
    await search('  DeVoPs ');
    expect(options().map((option) => option.querySelector('.item-title').textContent)).toEqual([tabs[0].title]);
    await search('GITHUB.COM');
    expect(options()).toHaveLength(1);
    expect(options()[0].textContent).toContain(tabs[1].title);
    await search('no match');
    expect(options()).toHaveLength(0);
    expect(selectAll.disabled).toBe(true);
    await search('');
    expect(options()).toHaveLength(tabs.length);
    expect(options()[2].getAttribute('aria-selected')).toBe('true');
  });

  it('only toggles matching tabs and saves selections across searches in tab order', async () => {
    await search('git');
    expect(selectAll.indeterminate).toBe(false);
    selectAll.click();
    await fixture.whenStable();
    expect(selectAll.checked).toBe(true);
    selectAll.click();
    await fixture.whenStable();
    options()[0].click();
    await fixture.whenStable();
    expect(selectAll.indeterminate).toBe(true);
    await search('fedora');
    expect(selectAll.checked).toBe(true);
    root.querySelector<HTMLButtonElement>('[data-testid=tab-selector-submit]').click();
    expect(close).toHaveBeenCalledWith([tabs[0], tabs[2]]);
  });
});
