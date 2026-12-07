import { TestBed } from '@angular/core/testing';
import {ImageUrlPipe} from './image-url-pipe';

describe('ImageUrlPipe', () => {
  it('create an instance', () => {
    const pipe = TestBed.runInInjectionContext(() => new ImageUrlPipe());
    expect(pipe).toBeTruthy();
  });
});
