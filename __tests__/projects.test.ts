import { ProjectRow, displayImageFor, projectToParams, rowToProject } from '@/modules/projects';
import { DEFAULT_ADJUSTMENTS, DEFAULT_SESSION } from '@/types';

const row: ProjectRow = {
  id: 'p1',
  name: 'Cat',
  original_uri: 'file:///o.jpg',
  original_width: 4000,
  original_height: 3000,
  working_uri: 'file:///w.jpg',
  working_width: 3000,
  working_height: 3000,
  tracing_uri: null,
  tracing_width: null,
  tracing_height: null,
  adjustments: JSON.stringify({ opacity: 0.3, grayscale: true }),
  session: JSON.stringify({ mode: 'anchored', transform: { scale: 2 } }),
  created_at: 1,
  updated_at: 2,
  last_opened_at: null,
  session_count: 3,
};

describe('project serialisation', () => {
  it('fills missing fields with defaults', () => {
    const p = rowToProject(row);
    expect(p.adjustments).toEqual({ ...DEFAULT_ADJUSTMENTS, opacity: 0.3, grayscale: true });
    expect(p.session.mode).toBe('anchored');
    expect(p.session.transform).toEqual({ ...DEFAULT_SESSION.transform, scale: 2 });
    expect(p.session.anchored).toEqual(DEFAULT_SESSION.anchored);
  });

  it('survives corrupt JSON', () => {
    const p = rowToProject({ ...row, adjustments: '{bad', session: '' });
    expect(p.adjustments).toEqual(DEFAULT_ADJUSTMENTS);
    expect(p.session).toEqual(DEFAULT_SESSION);
  });

  it('round-trips through SQL params in column order', () => {
    const params = projectToParams(rowToProject(row));
    expect(params).toHaveLength(17);
    expect(params[0]).toBe('p1');
    expect(params[3]).toBe(4000);
  });

  it('shows the working image until a tracing image exists', () => {
    const p = rowToProject(row);
    expect(displayImageFor(p).uri).toBe('file:///w.jpg');
    expect(displayImageFor({ ...p, tracingUri: 'file:///t.png', tracingWidth: 10, tracingHeight: 20 })).toEqual({
      uri: 'file:///t.png',
      width: 10,
      height: 20,
    });
  });
});
