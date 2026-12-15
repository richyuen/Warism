/**
 * The battle diorama's page opens on the land or on the sea (ADR-1293): the sea where the address asks for it
 * (`?sea=1`, or a sea battle of the game's after `#sea=`), else the land, as it always was.
 */
import { wantsSea } from './seaHandover';

void (wantsSea(location.hash, location.search) ? import('./seaMain') : import('./main'));
