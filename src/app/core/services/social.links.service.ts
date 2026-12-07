import {inject, Injectable} from '@angular/core';
import {ICrudService} from './base/services/crud.service';
import {CrudOperations} from './base/operations/crud.operations';
import {HttpClient} from '@angular/common/http';
import {environment} from '../../../environments/environment';
import { RUNTIME_CONFIG } from '../config/runtime-config';
import {Observable} from 'rxjs';
import {SocialLink} from '../models/social.link';
import {SocialLinkDto} from '../dto/social.link';
import {mapSocialLink} from '../mappers/social.link';
import {ApiState} from '../models/api.state';

const SOCIAL_LINKS_TIMEOUT_MS = 5_000;

@Injectable({
  providedIn: 'root'
})
export class SocialLinksService implements ICrudService<SocialLink> {

  private readonly baseUrl: string;
  private readonly entityName = 'SocialLink';

  private crudOps: CrudOperations<SocialLinkDto, SocialLink>;


  constructor() {
    const http = inject(HttpClient);
    this.baseUrl = `${inject(RUNTIME_CONFIG).apiUrl}/api/${environment.version}/social-links/translated`;

    this.crudOps = new CrudOperations(http, this.baseUrl, mapSocialLink, this.entityName);

  }

  getAll(): Observable<ApiState<SocialLink[]>> {
    return this.crudOps.getAll({timeout: SOCIAL_LINKS_TIMEOUT_MS});
  }

  getById(id: string): Observable<ApiState<SocialLink>> {
    return this.crudOps.getById(id);
  }

}
