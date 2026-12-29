import { describe, expect, it } from 'vitest'
import {
  DashboardConfigError,
  filterDashboardConfig,
  normalizeDashboardConfig,
} from '../shared/utils/dashboard'

const minimalConfig = {
  title: 'Test Dashboard',
  sections: [
    {
      title: 'Group One',
      items: [{ title: 'Example', url: 'https://example.com' }],
    },
  ],
}

describe('normalizeDashboardConfig', () => {
  it('applies defaults and generates stable identifiers', () => {
    const config = normalizeDashboardConfig(minimalConfig)

    expect(config).toEqual({
      version: 1,
      title: 'Test Dashboard',
      theme: 'system',
      defaultTarget: 'newtab',
      sections: [
        {
          id: 'group-one',
          title: 'Group One',
          items: [
            {
              id: 'example',
              title: 'Example',
              url: 'https://example.com',
            },
          ],
        },
      ],
    })
  })

  it('preserves all optional site, section and item fields', () => {
    const config = normalizeDashboardConfig({
      version: 1,
      title: '  Gensokyo  ',
      description: '  Services and links  ',
      icon: 'fa6-solid:torii-gate',
      footer: 'Footer text',
      theme: 'dark',
      defaultTarget: 'sametab',
      ipFilter: { allow: ['10.0.0.0/8'], deny: ['10.0.0.5'] },
      sections: [
        {
          id: 'custom id',
          title: 'Section',
          description: 'Section description',
          icon: 'fa6-solid:server',
          color: '#4F7CFF',
          collapsed: true,
          ipFilter: { allow: ['192.168.0.0/16'] },
          items: [
            {
              id: 'custom-item',
              title: 'Item',
              description: 'Item description',
              icon: 'simple-icons:proxmox',
              url: 'https://example.com/path',
              target: 'sametab',
              ipFilter: { deny: ['192.168.1.10'] },
            },
          ],
        },
      ],
    })

    expect(config.title).toBe('Gensokyo')
    expect(config.description).toBe('Services and links')
    expect(config.theme).toBe('dark')
    expect(config.defaultTarget).toBe('sametab')
    expect(config.icon).toBe('fa6-solid:torii-gate')
    expect(config.footer).toBe('Footer text')
    expect(config.ipFilter).toEqual({ allow: ['10.0.0.0/8'], deny: ['10.0.0.5'] })
    expect(config.sections[0]).toMatchObject({
      id: 'custom-id',
      title: 'Section',
      description: 'Section description',
      icon: 'fa6-solid:server',
      color: '#4f7cff',
      collapsed: true,
      ipFilter: { allow: ['192.168.0.0/16'] },
    })
    expect(config.sections[0]?.items[0]).toMatchObject({
      id: 'custom-item',
      title: 'Item',
      description: 'Item description',
      icon: 'simple-icons:proxmox',
      url: 'https://example.com/path',
      target: 'sametab',
      ipFilter: { deny: ['192.168.1.10'] },
    })
  })

  it('deduplicates generated identifiers while keeping explicit ones', () => {
    const config = normalizeDashboardConfig({
      title: 'Test',
      sections: [
        {
          title: 'Same',
          items: [
            { title: 'Same Item', url: '/one' },
            { title: 'Same Item', url: '/two' },
            { id: 'same-item', title: 'Explicit', url: '/three' },
          ],
        },
        {
          title: 'Same',
          items: [{ title: 'Other Item', url: 'mailto:test@example.com' }],
        },
      ],
    })

    expect(config.sections.map((section) => section.id)).toEqual(['same', 'same-2'])
    expect(config.sections[0]?.items.map((item) => item.id)).toEqual([
      'same-item',
      'same-item-2',
      'same-item-3',
    ])
  })

  it('supports clipboard items with or without an explicit target', () => {
    const config = normalizeDashboardConfig({
      title: 'Test',
      sections: [
        {
          title: 'Group',
          items: [
            { title: 'Server', target: 'clipboard', copy: 'mc.example.com' },
            { title: 'Inferred', copy: 'inferred.example.com' },
            { title: 'From URL', target: 'clipboard', url: 'https://copy.example.com' },
          ],
        },
      ],
    })

    const items = config.sections[0]?.items ?? []
    expect(items[0]).toEqual({
      id: 'server',
      title: 'Server',
      target: 'clipboard',
      copy: 'mc.example.com',
    })
    expect(items[1]).toMatchObject({ target: 'clipboard', copy: 'inferred.example.com' })
    expect(items[2]).toMatchObject({ target: 'clipboard', copy: 'https://copy.example.com' })
    expect(items[2]?.url).toBeUndefined()
  })

  it('accepts safe URL schemes and relative paths', () => {
    const urls = [
      'http://example.com',
      'https://example.com/path?q=1',
      'mailto:test@example.com',
      'tel:+123456789',
      '/internal/path',
      '//cdn.example.com/asset',
    ]
    const config = normalizeDashboardConfig({
      title: 'Test',
      sections: [
        {
          title: 'Group',
          items: urls.map((url, index) => ({ title: `Item ${index}`, url })),
        },
      ],
    })
    expect(config.sections[0]?.items).toHaveLength(urls.length)
  })

  it('omits empty IP filter arrays', () => {
    const config = normalizeDashboardConfig({
      title: 'Test',
      ipFilter: { allow: [], deny: [] },
      sections: [
        {
          title: 'Group',
          items: [{ title: 'Item', url: '/x', ipFilter: { allow: [] } }],
        },
      ],
    })
    expect(config.ipFilter).toBeUndefined()
    expect(config.sections[0]?.ipFilter).toBeUndefined()
    expect(config.sections[0]?.items[0]?.ipFilter).toBeUndefined()
  })

  it('deduplicates IP rules and accepts wildcards', () => {
    const config = normalizeDashboardConfig({
      title: 'Test',
      ipFilter: { allow: ['10.0.0.0/8', '10.0.0.0/8', '*'], deny: [' 203.0.113.7 '] },
      sections: [],
    })
    expect(config.ipFilter).toEqual({ allow: ['10.0.0.0/8', '*'], deny: ['203.0.113.7'] })
  })

  it('normalizes internalAccess and internal flags', () => {
    const config = normalizeDashboardConfig({
      title: 'Internal',
      internalAccess: {
        allow: ['fdd0:5ad7:5f56::/48'],
        deny: ['fdd0:5ad7:5f56:f001::/64'],
      },
      sections: [
        {
          title: 'Internal group',
          internal: true,
          items: [
            { title: 'Internal service', url: 'https://example.com/internal', internal: true },
          ],
        },
        {
          title: 'Mixed group',
          internal: false,
          items: [{ title: 'Public service', url: 'https://example.com/public', internal: false }],
        },
      ],
    })

    expect(config.internalAccess).toEqual({
      allow: ['fdd0:5ad7:5f56::/48'],
      deny: ['fdd0:5ad7:5f56:f001::/64'],
    })
    expect(config.sections[0]?.internal).toBe(true)
    expect(config.sections[0]?.items[0]?.internal).toBe(true)
    expect(config.sections[1]?.internal).toBeUndefined()
    expect(config.sections[1]?.items[0]?.internal).toBeUndefined()
  })

  it('requires internalAccess when internal flags are used', () => {
    expect(() =>
      normalizeDashboardConfig({
        title: 'Test',
        sections: [{ title: 'Group', internal: true, items: [] }],
      }),
    ).toThrow(/sections\[0\]\.internal: requires a top-level "internalAccess" rule/)

    expect(() =>
      normalizeDashboardConfig({
        title: 'Test',
        sections: [
          {
            title: 'Group',
            items: [{ title: 'Item', url: '/x', internal: true }],
          },
        ],
      }),
    ).toThrow(/sections\[0\]\.items\[0\]\.internal: requires a top-level "internalAccess" rule/)
  })

  it('rejects invalid internalAccess and internal flag types', () => {
    expect(() =>
      normalizeDashboardConfig({
        title: 'Test',
        internalAccess: { allow: ['not-an-ip'] },
        sections: [],
      }),
    ).toThrow(/internalAccess\.allow\[0\]: is not a valid IP or CIDR rule/)

    expect(() =>
      normalizeDashboardConfig({
        title: 'Test',
        internalAccess: { allow: ['10.0.0.0/8'] },
        sections: [{ title: 'Group', internal: 'yes', items: [] }],
      }),
    ).toThrow(/sections\[0\]\.internal: must be a boolean/)
  })

  it.each([
    [null, /\$: must be an object/],
    [{ sections: [] }, /title: must not be empty/],
    [{ title: 'Test' }, /sections: must be an array/],
    [{ title: 'Test', version: 2, sections: [] }, /version: only version 1 is supported/],
    [{ title: 'Test', theme: 'pink', sections: [] }, /theme: must be/],
    [{ title: 'Test', defaultTarget: 'clipboard', sections: [] }, /defaultTarget: must be/],
    [{ title: 'Test', icon: 'not-an-icon', sections: [] }, /icon: must be an Iconify name/],
    [
      { title: 'Test', sections: [{ title: 'Group', color: 'red', items: [] }] },
      /sections\[0\]\.color: must be a hex color/,
    ],
    [
      { title: 'Test', sections: [{ title: 'Group', color: '#12345', items: [] }] },
      /sections\[0\]\.color: must be a hex color/,
    ],
    [
      { title: 'Test', ipFilter: { allow: ['not-an-ip'] }, sections: [] },
      /ipFilter\.allow\[0\]: is not a valid IP or CIDR rule/,
    ],
    [
      { title: 'Test', ipFilter: { allow: '10.0.0.0/8' }, sections: [] },
      /ipFilter\.allow: must be an array of IP or CIDR strings/,
    ],
    [{ title: 'Test', sections: ['bad'] }, /sections\[0\]: must be an object/],
    [
      { title: 'Test', sections: [{ title: 'Group', items: 'bad' }] },
      /sections\[0\]\.items: must be an array/,
    ],
  ])('rejects invalid configuration %#', (input, pattern) => {
    expect(() => normalizeDashboardConfig(input)).toThrow(DashboardConfigError)
    expect(() => normalizeDashboardConfig(input)).toThrow(pattern)
  })

  it.each([
    ['https://example.com', 'javascript:alert(1)'],
    ['https://example.com', 'data:text/html,test'],
    ['https://example.com', 'example.com'],
  ])('rejects unsafe item URLs', (_valid, unsafe) => {
    expect(() =>
      normalizeDashboardConfig({
        title: 'Test',
        sections: [{ title: 'Group', items: [{ title: 'Item', url: unsafe }] }],
      }),
    ).toThrow(/url: must be an http\(s\), mailto, or tel URL/)
  })

  it('rejects clipboard items without a value and ambiguous copy fields', () => {
    expect(() =>
      normalizeDashboardConfig({
        title: 'Test',
        sections: [{ title: 'Group', items: [{ title: 'Item', target: 'clipboard' }] }],
      }),
    ).toThrow(/clipboard items require either "copy" or "url"/)

    expect(() =>
      normalizeDashboardConfig({
        title: 'Test',
        sections: [
          {
            title: 'Group',
            items: [{ title: 'Item', url: 'https://example.com', copy: 'value' }],
          },
        ],
      }),
    ).toThrow(/copy: "copy" is only allowed when target is "clipboard"/)
  })
})

describe('filterDashboardConfig', () => {
  const config = normalizeDashboardConfig({
    title: 'Filtered',
    footer: 'Footer',
    ipFilter: { allow: ['10.0.0.0/8', '203.0.113.0/24'] },
    sections: [
      {
        title: 'Public',
        items: [
          { title: 'Always', url: 'https://example.com/always' },
          {
            title: 'Denied',
            url: 'https://example.com/denied',
            ipFilter: { deny: ['203.0.113.7'] },
          },
          {
            title: 'Local only',
            url: 'https://example.com/local',
            ipFilter: { allow: ['10.0.0.0/8'] },
          },
        ],
      },
      {
        title: 'Internal',
        ipFilter: { allow: ['10.0.0.0/8'] },
        items: [{ title: 'Secret', url: 'https://example.com/secret' }],
      },
      {
        title: 'Empty after filtering',
        items: [{ title: 'Hidden', url: 'https://example.com/hidden', ipFilter: { deny: ['*'] } }],
      },
    ],
  })

  it('hides denied items and sections for a matching visitor', () => {
    const filtered = filterDashboardConfig(config, '203.0.113.7')
    expect(filtered.sections.map((section) => section.title)).toEqual(['Public'])
    expect(filtered.sections[0]?.items.map((item) => item.title)).toEqual(['Always'])
    expect(filtered.title).toBe('Filtered')
    expect(filtered.footer).toBe('Footer')
  })

  it('keeps section and item metadata while filtering', () => {
    const filtered = filterDashboardConfig(config, '10.1.2.3')
    expect(filtered.sections.map((section) => section.title)).toEqual(['Public', 'Internal'])
    expect(filtered.sections[0]?.items.map((item) => item.title)).toEqual([
      'Always',
      'Denied',
      'Local only',
    ])
    expect(filtered.sections[1]?.items.map((item) => item.title)).toEqual(['Secret'])
  })

  it('hides every section when the global filter rejects the IP', () => {
    expect(filterDashboardConfig(config, '198.51.100.9').sections).toEqual([])
  })

  it('fails closed for allowed-only filters when the IP is unknown', () => {
    expect(filterDashboardConfig(config, null).sections).toEqual([])
  })

  it('returns the complete config when no IP filter exists', () => {
    const unfiltered = normalizeDashboardConfig(minimalConfig)
    expect(filterDashboardConfig(unfiltered, null)).toEqual(unfiltered)
    expect(filterDashboardConfig(unfiltered, '203.0.113.1')).toEqual(unfiltered)
  })

  it('bypasses all IP filters when the X-Forwarded-For header is absent', () => {
    expect(filterDashboardConfig(config, '198.51.100.9', { hasForwardedFor: false })).toEqual(
      config,
    )
  })
})

describe('internal access', () => {
  const internalConfig = normalizeDashboardConfig({
    title: 'Internal',
    internalAccess: {
      allow: ['fdd0:5ad7:5f56::/48'],
      deny: ['fdd0:5ad7:5f56:f001::/64'],
    },
    sections: [
      {
        title: 'Gensokyo Network',
        internal: true,
        items: [{ title: 'Internal One', url: 'https://example.com/one' }],
      },
      {
        title: 'Public',
        items: [{ title: 'Public One', url: 'https://example.com/public' }],
      },
      {
        title: 'Mixed',
        items: [
          {
            title: 'Internal Item',
            url: 'https://example.com/private',
            internal: true,
          },
          { title: 'Public Item', url: 'https://example.com/open' },
        ],
      },
    ],
  })

  it('shows internal items inside the allow range and outside the deny range', () => {
    const filtered = filterDashboardConfig(internalConfig, 'fdd0:5ad7:5f56:0001::42')
    expect(filtered.sections.map((section) => section.title)).toEqual([
      'Gensokyo Network',
      'Public',
      'Mixed',
    ])
    expect(filtered.sections[2]?.items.map((item) => item.title)).toEqual([
      'Internal Item',
      'Public Item',
    ])
  })

  it.each(['fdd0:5ad7:5f56:f001::1', '2001:db8::1'])('hides internal items for %s', (visitorIp) => {
    const filtered = filterDashboardConfig(internalConfig, visitorIp)
    expect(filtered.sections.map((section) => section.title)).toEqual(['Public', 'Mixed'])
    expect(filtered.sections[1]?.items.map((item) => item.title)).toEqual(['Public Item'])
  })

  it('shows everything when no X-Forwarded-For header is present', () => {
    const filtered = filterDashboardConfig(internalConfig, '2001:db8::1', {
      hasForwardedFor: false,
    })
    expect(filtered).toEqual(internalConfig)
  })

  it('applies internal filtering when X-Forwarded-For is present but the IP is unknown', () => {
    const filtered = filterDashboardConfig(internalConfig, null, { hasForwardedFor: true })
    expect(filtered.sections.map((section) => section.title)).toEqual(['Public', 'Mixed'])
    expect(filtered.sections[1]?.items.map((item) => item.title)).toEqual(['Public Item'])
  })
})
