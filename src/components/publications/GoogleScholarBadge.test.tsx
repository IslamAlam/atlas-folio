import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { scholarIcon } from '../../utils/scholar-icon';
import { GoogleScholarBadge } from './GoogleScholarBadge';

afterEach(cleanup);

describe('GoogleScholarBadge', () => {
  it.each([
    [11, 'Cited by', '11'],
    [16608, 'Cited by', '16.6K'],
    [0, 'Scholar', 'cite'],
    [undefined, 'Scholar', 'cite'],
  ])('shows count %s as "%s | %s" with the icon', (count, name, value) => {
    render(
      <GoogleScholarBadge scholarUserId="u" googleScholarId="p" count={count} icon={scholarIcon} />,
    );
    const link = screen.getByRole('link');
    expect([...link.children].map((part) => part.textContent)).toEqual([name, value]);
    expect(link.querySelector('svg path')).not.toBeNull();
  });
});
