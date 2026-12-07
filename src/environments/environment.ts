import { LanguageOption } from '../app/core/models/languages';

// Deployment URLs come from runtime configuration.
export const environment = {
  version: 'v1',
  seoTitleSuffix: ' | Mateusz Malich',
  languagesOptions: [
    { code: 'pl', label: 'Polski', url: '/' },
    { code: 'en', label: 'English', url: '/en/' },
  ] as LanguageOption[],
};
