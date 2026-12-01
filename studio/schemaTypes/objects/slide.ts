import {defineArrayMember, defineField, defineType} from 'sanity'
import {ImagesIcon} from '@sanity/icons/Images'

export const SLIDE_LAYOUTS = [
  {title: 'Single photo · fit to screen', value: 'single-contain', count: 1},
  {title: 'Single photo · fit with margin', value: 'single-contain-with-margin', count: 1},
  {title: 'Single photo · fill screen', value: 'single-cover', count: 1},
  {title: 'Pair · left photo fills', value: 'double-split-left-cover', count: 2},
  {title: 'Pair · right photo fills', value: 'double-split-right-cover', count: 2},
] as const

const countFor = (layout?: string) => SLIDE_LAYOUTS.find((l) => l.value === layout)?.count

export const slide = defineType({
  name: 'slide',
  title: 'Slide',
  type: 'object',
  icon: ImagesIcon,
  fields: [
    defineField({
      name: 'layout',
      type: 'string',
      initialValue: 'single-contain',
      options: {
        list: SLIDE_LAYOUTS.map(({title, value}) => ({title, value})),
        layout: 'radio',
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'images',
      title: 'Photos',
      type: 'array',
      of: [defineArrayMember({type: 'photo'})],
      options: {layout: 'grid'},
      validation: (rule) =>
        rule.required().custom((images, context) => {
          const expected = countFor((context.parent as {layout?: string})?.layout)
          if (!expected) return true
          const n = images?.length ?? 0
          return n === expected
            ? true
            : `This layout needs exactly ${expected} photo${expected > 1 ? 's' : ''} (has ${n}).`
        }),
    }),
  ],
  preview: {
    select: {layout: 'layout', media: 'images.0', second: 'images.1'},
    prepare({layout, media, second}) {
      const title = SLIDE_LAYOUTS.find((l) => l.value === layout)?.title ?? 'Slide'
      return {title, subtitle: second ? '2 photos' : '1 photo', media}
    },
  },
})
