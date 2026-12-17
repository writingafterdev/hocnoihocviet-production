import type { Shape } from '@/core/chain/types';

/** Writing-workbench palette (ink track + brand softs). */
export const CL = {
  // Brand 2026: neutral greys, blue and tomato as primaries, leaf for "done". (Names kept so every screen follows.)
  ink: '#171717', ink8: '#262626', ink7: '#404040', ink6: '#525252', ink5: '#737373', ink4: '#A3A3A3', ink3: '#D4D4D4', ink2: '#E5E5E5', ink1: '#F0F0F0',
  border: 'rgba(0,0,0,0.1)', mint: '#77A1DD', green: '#2D881A', mintSoft: '#EDF7EA', greenText: '#2D6E1E', yellowSoft: '#EEF3FC', yellowText: '#2F62C4', red: '#D2401B', redSoft: '#FFF0EB', redText: '#B33A1A', panel: '#FAFAFA', cream: '#FAFAFA',
  sans: 'var(--font-sans)', serif: 'var(--font-serif)',
};

export const EASE = 'cubic-bezier(.16,1,.3,1)';


export const CL_SHAPE_LABEL: Record<Shape, string> = { verdict: 'Chọn phía', cause: 'Nguyên nhân', problem: 'Vấn đề', planproblem: 'Vấn đề của kế hoạch', effect: 'Ảnh hưởng', solution: 'Giải pháp' };


export const CL_CIRC = ['①', '②', '③', '④'];


