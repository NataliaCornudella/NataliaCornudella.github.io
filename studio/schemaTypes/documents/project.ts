import {defineArrayMember, defineField, defineType} from 'sanity'
import {ProjectsIcon} from '@sanity/icons/Projects'
import {orderRankField, orderRankOrdering} from '@sanity/orderable-document-list'

export const project = defineType({
  name: 'project',
  type: 'document',
  icon: ProjectsIcon,
  orderings: [orderRankOrdering],
  fields: [
    defineField({
      name: 'title',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slug',
      type: 'slug',
      description: 'Used in the page address, e.g. nataliacornudella.com/projects/sin-carne',
      options: {source: 'title', maxLength: 80},
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'client',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'year',
      type: 'string',
      validation: (rule) =>
        rule
          .required()
          .regex(/^\d{4}$/, {name: 'year'})
          .error('Use a four-digit year, e.g. 2025'),
    }),
    defineField({
      name: 'cover',
      type: 'photo',
      description: 'Shown on the home slider, the index grid and related projects.',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slides',
      type: 'array',
      of: [defineArrayMember({type: 'slide'})],
      validation: (rule) => rule.required().min(1),
    }),
    defineField({
      name: 'description',
      type: 'text',
      rows: 3,
      description: 'Optional. Used for search engines and link previews.',
    }),
    defineField({
      name: 'legacyId',
      title: 'Legacy ID',
      type: 'number',
      description: 'Number from the old site, used to redirect old project.html?id=… links.',
      readOnly: true,
      hidden: ({value}) => value === undefined,
    }),
    orderRankField({type: 'project', newItemPosition: 'before'}),
  ],
  preview: {
    select: {title: 'title', client: 'client', year: 'year', media: 'cover'},
    prepare: ({title, client, year, media}) => ({
      title,
      subtitle: [client, year].filter(Boolean).join(' / '),
      media,
    }),
  },
})
