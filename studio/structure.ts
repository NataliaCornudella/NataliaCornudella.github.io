import type {StructureResolver} from 'sanity/structure'
import {CogIcon} from '@sanity/icons/Cog'
import {ProjectsIcon} from '@sanity/icons/Projects'
import {orderableDocumentListDeskItem} from '@sanity/orderable-document-list'

export const SINGLETON_TYPES = new Set(['siteSettings'])

export const structure: StructureResolver = (S, context) =>
  S.list()
    .title('Content')
    .items([
      orderableDocumentListDeskItem({
        type: 'project',
        title: 'Projects (drag to reorder)',
        icon: ProjectsIcon,
        S,
        context,
      }),
      S.divider(),
      S.listItem()
        .title('Information')
        .icon(CogIcon)
        .child(S.document().schemaType('siteSettings').documentId('siteSettings')),
    ])
