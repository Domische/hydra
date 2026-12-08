
export interface Project {
  id: string;
  title: string;
  description: string;
  color: string;
  isArchived: boolean;
  isFavorite?: boolean;
  createdAt: string;
  updatedAt: string;
}
