import {defineArrayMember, defineField, defineType} from 'sanity'
import {CogIcon} from '@sanity/icons/Cog'

export const siteSettings = defineType({
  name: 'siteSettings',
  title: 'Information',
  type: 'document',
  icon: CogIcon,
  groups: [
    {name: 'about', title: 'About', default: true},
    {name: 'contact', title: 'Contact'},
    {name: 'seo', title: 'SEO & sharing'},
  ],
  fields: [
    defineField({
      name: 'bio',
      type: 'text',
      rows: 8,
      group: 'about',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'clients',
      title: 'Selected clients',
      type: 'array',
      group: 'about',
      of: [defineArrayMember({type: 'string'})],
      validation: (rule) => rule.unique(),
    }),
    defineField({
      name: 'email',
      type: 'string',
      group: 'contact',
      validation: (rule) => rule.email(),
    }),
    defineField({
      name: 'phone',
      type: 'string',
      group: 'contact',
      description: 'Written as it should appear, e.g. 0034 644 473 772. The call link is built from it.',
      validation: (rule) =>
        rule.regex(/^[+\d][\d\s]+$/, {name: 'phone number'}).error('Digits and spaces only'),
    }),
    defineField({
      name: 'instagram',
      type: 'url',
      group: 'contact',
      description: 'Full profile URL, e.g. https://www.instagram.com/natalia.cornudella/',
      validation: (rule) => rule.uri({scheme: ['https']}),
    }),
    defineField({
      name: 'seoDescription',
      title: 'Site description',
      type: 'text',
      rows: 3,
      group: 'seo',
      description: 'Shown by Google and in link previews. About 150 characters.',
      validation: (rule) => rule.max(180).warning('Keep it under ~160 characters'),
    }),
    defineField({
      name: 'shareImage',
      title: 'Default share image',
      type: 'photo',
      group: 'seo',
      description: 'Used in link previews for pages without their own image.',
    }),
  ],
  preview: {prepare: () => ({title: 'Information'})},
})
