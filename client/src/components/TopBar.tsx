'use client';

import React from 'react';
import { SearchPanel } from './search/SearchPanel';

export function TopBar() {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex h-20 items-center justify-end px-8 max-md:px-4">
      {/* Right: Search */}
      <div className="pointer-events-auto">
        <SearchPanel />
      </div>
    </header>
  );
}
