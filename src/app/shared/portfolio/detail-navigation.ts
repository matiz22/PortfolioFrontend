export const DETAIL_CATEGORIES = {
  projects: {
    archive: '/projects',
    detail: '/project',
    label: $localize`:@@detail.nav.projects:Projects`,
    allLabel: $localize`:@@detail.nav.allProjects:All projects`,
  },
  work: {
    archive: '/realizations',
    detail: '/realization',
    label: $localize`:@@detail.nav.work:Client work`,
    allLabel: $localize`:@@detail.nav.allWork:All client work`,
  },
  experience: {
    archive: '/jobs',
    detail: '/job',
    label: $localize`:@@detail.nav.experience:Experience`,
    allLabel: $localize`:@@detail.nav.allExperience:All experience`,
  },
  education: {
    archive: '/education',
    detail: '/education',
    label: $localize`:@@detail.nav.education:Education`,
    allLabel: $localize`:@@detail.nav.allEducation:All education`,
  },
  certifications: {
    archive: '/certifications',
    detail: '/certification',
    label: $localize`:@@detail.nav.certificates:Certificates`,
    allLabel: $localize`:@@detail.nav.allCertificates:All certificates`,
  },
} as const;

export type DetailCategory = keyof typeof DETAIL_CATEGORIES;

export function detailCategoryForUrl(url: string): DetailCategory | undefined {
  const path = url.split(/[?#]/)[0];
  return (Object.keys(DETAIL_CATEGORIES) as DetailCategory[]).find((category) => {
    const prefix = `${DETAIL_CATEGORIES[category].detail}/`;
    return path.startsWith(prefix) && /^[^/;]+$/.test(path.slice(prefix.length));
  });
}
