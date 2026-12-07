import {inject, Pipe, PipeTransform} from '@angular/core';
import { RUNTIME_CONFIG } from '../../core/config/runtime-config';

@Pipe({
  name: 'imageUrl'
})
export class ImageUrlPipe implements PipeTransform {

  private readonly config = inject(RUNTIME_CONFIG);

  transform(relativePath: string | null | undefined): string {
    if (!relativePath) return '';

    if (relativePath.startsWith('http')) {
      return relativePath;
    }

    const baseUrl = `${this.config.apiUrl}/storage`;
    return baseUrl ? `${baseUrl}/${relativePath}` : relativePath;
  }

}
