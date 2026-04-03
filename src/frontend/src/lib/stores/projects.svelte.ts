import { writable, type Writable } from 'svelte/store';
import type { Project } from '../../../../lib/types';

export const projectStore: Writable<Project[]> = writable<Project[]>([]);
