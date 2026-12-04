import { mount } from '@pollium/readable-react/app/mount';
import { appOptions } from '@/app/options';
import { withViewTransitions } from '@/app/with-view-transitions';

withViewTransitions(mount(appOptions));
