import {inject, Injectable} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {environment} from '../../../environments/environment';
import { RUNTIME_CONFIG } from '../config/runtime-config';
import {Contact} from '../models/contact';
import {catchError, map, Observable, of} from 'rxjs';
import {mapContactDto} from '../mappers/contact.dto';

@Injectable({
  providedIn: 'root'
})
export class ContactService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl: string;

  constructor() {
    this.baseUrl = `${inject(RUNTIME_CONFIG).apiUrl}/api/${environment.version}/send-email`;
  }

  sendEmail(contact: Contact): Observable<boolean> {
    if (contact.company && contact.company.trim().length > 0) {
      return of(true);
    }

    return this.http.post<unknown>(this.baseUrl, mapContactDto(contact, 'contact_form')).pipe(
      map(() => true),
      catchError(() => of(false))
    );
  }
}
