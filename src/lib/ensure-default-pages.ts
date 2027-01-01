import { prisma } from './prisma';

export async function ensureDefaultLegalPages() {
  try {
    const adminUser = await prisma.user.findFirst({
      orderBy: { createdAt: 'asc' },
    });
    if (!adminUser) return;

    // 1. Terms & Conditions
    const existingTerms = await prisma.post.findFirst({
      where: {
        OR: [{ slug: 'terms' }, { slugDv: 'terms' }, { slug: 'terms-and-conditions' }],
      },
    });

    if (!existingTerms) {
      await prisma.post.create({
        data: {
          slug: 'terms',
          slugDv: 'terms',
          type: 'PAGE',
          status: 'PUBLISHED',
          statusEn: 'PUBLISHED',
          statusDv: 'PUBLISHED',
          featured: false,
          breaking: false,
          memberOnly: false,
          navVisibility: true,
          authorId: adminUser.id,
          titleEn: 'Terms & Conditions',
          titleDv: 'ޚިދުމަތުގެ ޝަރުޠުތައް',
          excerptEn: 'Terms and conditions for using Ridhali Online Media.',
          excerptDv: 'ރިދަލި އޮންލައިން މީޑިއާގެ ވެބްސައިޓް ބޭނުންކުރުމުގެ އުޞޫލުތަކާއި ޝަރުޠުތައް.',
          contentEn: `Welcome to Ridhali Online Media. By accessing and using our website, you agree to comply with and be bound by the following terms and conditions.

1. Content & Copyright
All articles, photographs, and digital media published on Ridhali are the intellectual property of Ridhali Online Media or their respective copyright holders. Reproduction, republication, or commercial distribution without prior written authorization is strictly prohibited.

2. Reader Conduct & Discussions
Readers are encouraged to participate in discussions and submit comments respectfully. Content that contains defamation, hate speech, harassment, vulgarity, or false information will be removed without notice.

3. Modifications to Terms
Ridhali Online Media reserves the right to revise or update these terms at any time. Continued use of the website constitutes acceptance of the amended terms.

If you have any questions regarding these terms, please contact our editorial office at info@ridhali.mv.`,
          contentDv: `ރިދަލި އޮންލައިން މީޑިއާގެ ވެބްސައިޓް ބޭނުންކުރެއްވުމަށް މަރުޙަބާ. މި ވެބްސައިޓް ބޭނުންކުރައްވާ ކޮންމެ ފަރާތަކުން ތިރީގައި ބަޔާންކޮށްފައިވާ އުޞޫލުތަކާއި ޝަރުޠުތަކަށް ފުރިހަމައަށް އެއްބަސްވާންޖެހޭނެއެވެ.

1. ކޮންޓެންޓާއި ކޮޕީރައިޓް
ރިދަލި އޮންލައިން މީޑިއާގައި ޝާއިޢުކުރެވޭ އެންމެހައި ޚަބަރުތަކާއި، މަޒުމޫނުތަކާއި، ފޮޓޯ އަދި ވީޑިއޯތަކުގެ ފުރިހަމަ މިލްކުވެރިކަން ލިބިގެންވަނީ ރިދަލި މީޑިއާއަށެވެ. ރަސްމީ ހުއްދައަކާ ނުލައި އަދި ޙަވާލާ ދިނުމަކާ ނުލައި މި މަޢުލޫމާތު ނަކަލުކުރުމާއި އަލުން ޝާއިޢުކުރުމަކީ މަނާކަމެކެވެ.

2. ކިޔުންތެރިންގެ ޚިޔާލުފާޅުކުރުން
ލިޔުންތަކަށް ޚިޔާލު ފާޅުކުރުމުގައި އިސްލާމީ ރިވެތި އަދަބުތަކާއި ޤާނޫނީ ހަމަތަކަށް އިޙްތިރާމްކުރަންވާނެއެވެ. މީހުންގެ އަބުރަށް އަރައިގަތުމާއި، ހުތުރު ބަސްމަގު ބޭނުންކުރުމާއި، ދޮގު މަޢުލޫމާތު ފެތުރުން އެކުލެވޭ އެއްވެސް ޚިޔާލެއް ޝާއިޢެއް ނުކުރެވޭނެއެވެ.

3. ޝަރުޠުތަކަށް ބަދަލު ގެނައުން
މި ޝަރުޠުތަކަށް ބަދަލު ގެނައުމުގެ ފުރިހަމަ އިޚްތިޔާރު ރިދަލި އޮންލައިން މީޑިއާއަށް ލިބިގެންވެއެވެ.

މި އުޞޫލުތަކާ ގުޅޭގޮތުން އެއްވެސް ސުވާލެއް ވާނަމަ info@ridhali.mv އަށް އީމެއިލް ކުރައްވާށެވެ.`,
          metaTitleEn: 'Terms & Conditions - Ridhali Online Media',
          metaTitleDv: 'ޚިދުމަތުގެ ޝަރުޠުތައް - ރިދަލި އޮންލައިން މީޑިއާ',
          metaDescEn: 'Official terms and conditions for Ridhali Online Media visitors and readers.',
          metaDescDv: 'ރިދަލި އޮންލައިން މީޑިއާގެ ރަސްމީ ޚިދުމަތުގެ ޝަރުޠުތައް.',
          builderBlocks: '[]',
          builderBlocksDv: '[]',
        },
      });
    } else if (
      existingTerms.status !== 'PUBLISHED' ||
      existingTerms.statusEn !== 'PUBLISHED' ||
      existingTerms.statusDv !== 'PUBLISHED'
    ) {
      await prisma.post.update({
        where: { id: existingTerms.id },
        data: {
          status: 'PUBLISHED',
          statusEn: 'PUBLISHED',
          statusDv: 'PUBLISHED',
        },
      });
    }

    // 2. Privacy Policy
    const existingPrivacy = await prisma.post.findFirst({
      where: {
        OR: [{ slug: 'privacy' }, { slugDv: 'privacy' }, { slug: 'privacy-policy' }],
      },
    });

    if (!existingPrivacy) {
      await prisma.post.create({
        data: {
          slug: 'privacy',
          slugDv: 'privacy',
          type: 'PAGE',
          status: 'PUBLISHED',
          statusEn: 'PUBLISHED',
          statusDv: 'PUBLISHED',
          featured: false,
          breaking: false,
          memberOnly: false,
          navVisibility: true,
          authorId: adminUser.id,
          titleEn: 'Privacy Policy',
          titleDv: 'ޕްރައިވަސީ ޕޮލިސީ',
          builderBlocks: '[]',
          builderBlocksDv: '[]',
          excerptEn: 'Privacy policy and data protection principles of Ridhali Online Media.',
          excerptDv: 'ރިދަލި އޮންލައިން މީޑިއާގެ ޕްރައިވަސީ ޕޮލިސީ އަދި މަޢުލޫމާތު ރައްކާތެރިކުރުމުގެ އުޞޫލު.',
          contentEn: `Ridhali Online Media is committed to safeguarding the privacy and personal data of our readers and visitors.

1. Information We Collect
We only gather essential information provided voluntarily, such as reader display names submitted with comments, contact emails, and aggregate anonymized analytics to improve performance.

2. Data Protection & Sharing
We do not sell, rent, or trade your personal information to third parties.

3. Cookies
We may utilize standard functional cookies strictly to maintain user language choices and reader preference states.

If you have questions regarding our privacy practices, contact us at info@ridhali.mv.`,
          contentDv: `ރިދަލި އޮންލައިން މީޑިއާއަކީ ކިޔުންތެރިންގެ ޒާތީ މަޢުލޫމާތާއި ޕްރައިވަސީއަށް ފުރިހަމައަށް އިޙްތިރާމްކޮށް ރައްކާތެރިކަން ފޯރުކޮށްދޭ މީޑިއާއެކެވެ.

1. އެއްކުރެވޭ މަޢުލޫމާތު
އަޅުގަނޑުމެން އެއްކުރަނީ ކިޔުންތެރިން އަމިއްލައަށް ޚިޔާލު ފާޅުކުރުމަށް ހުށަހަޅާ ނަން ނުވަތަ ގުޅުމަށް ފޮނުވާ އީމެއިލް ފަދަ އަސާސީ މަޢުލޫމާތުތައް އެކަންޏެވެ.

2. މަޢުލޫމާތު ހިއްސާކުރުން
ކިޔުންތެރިންގެ އެއްވެސް ޒާތީ މަޢުލޫމާތެއް ތިންވަނަ ފަރާތަކަށް ނުވިއްކާނެ އަދި އިޝްތިހާރުގެ ބޭނުމަށް ބޭނުމެއް ނުކުރާނެއެވެ.

3. ގުޅުއްވުމަށް
ޕްރައިވަސީ ޕޮލިސީއާ ގުޅޭގޮތުން އިތުރު މަޢުލޫމާތު ސާފުކުރެއްވުމަށް info@ridhali.mv އަށް އީމެއިލް ކުރައްވާށެވެ.`,
          metaTitleEn: 'Privacy Policy - Ridhali Online Media',
          metaTitleDv: 'ޕްރައިވަސީ ޕޮލިސީ - ރިދަލި އޮންލައިން މީޑިއާ',
          metaDescEn: 'Privacy policy and reader data protection at Ridhali Online Media.',
          metaDescDv: 'ރިދަލި އޮންލައިން މީޑިއާގެ ޕްރައިވަސީ ޕޮލިސީ.',
        },
      });
    } else if (
      existingPrivacy.status !== 'PUBLISHED' ||
      existingPrivacy.statusEn !== 'PUBLISHED' ||
      existingPrivacy.statusDv !== 'PUBLISHED'
    ) {
      await prisma.post.update({
        where: { id: existingPrivacy.id },
        data: {
          status: 'PUBLISHED',
          statusEn: 'PUBLISHED',
          statusDv: 'PUBLISHED',
        },
      });
    }
  } catch (err) {
    console.error('Error ensuring default legal pages:', err);
  }
}

