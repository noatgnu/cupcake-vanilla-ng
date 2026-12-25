import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { ApiService } from './api';
import { CUPCAKE_CORE_CONFIG } from './auth';
import { ResourceRole } from '../models/enums';

const API = 'http://localhost:8000/api/v1';

describe('Requests the core API service sends to the backend', () => {
  let httpMock: HttpTestingController;
  let api: ApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CUPCAKE_CORE_CONFIG, useValue: { apiUrl: API } }
      ]
    });
    httpMock = TestBed.inject(HttpTestingController);
    api = TestBed.inject(ApiService);
  });

  afterEach(() => httpMock.verify());

  function expectRequest(method: string, url: string, body: unknown, response: object = {}) {
    const req = httpMock.expectOne(r => r.urlWithParams === `${API}${url}`);
    expect(req.request.method).toBe(method);
    expect(req.request.body).toEqual(body);
    req.flush(response);
  }

  it('reads site settings from the hyphenated route and unwraps the page', () => {
    api.getSiteConfig().subscribe(configs => expect(configs[0].siteName).toBe('Lab'));
    expectRequest('GET', '/site-config/', null, { count: 1, results: [{ id: 1, site_name: 'Lab' }] });
  });

  it('saves site settings with snake case keys', () => {
    api.updateSiteConfig(1, { siteName: 'Lab' }).subscribe();
    expectRequest('PATCH', '/site-config/1/', { site_name: 'Lab' }, { id: 1 });
  });

  it('lists the shared document root folders', () => {
    api.getRootAnnotationFolders({ isSharedDocumentFolder: true }).subscribe(page => expect(page.count).toBe(0));
    expectRequest('GET', '/annotation-folders/root_folders/?is_shared_document_folder=true', null, { count: 0, results: [] });
  });

  it('reads the folders and files inside a folder', () => {
    api.getAnnotationFolderContents(4).subscribe(contents => {
      expect(contents.folders[0].folderName).toBe('Gels');
      expect(contents.annotations[0].annotationType).toBe('image');
    });
    expectRequest('GET', '/annotation-folders/4/children/', null, {
      folders: [{ id: 5, folder_name: 'Gels' }],
      annotations: [{ id: 9, annotation_type: 'image' }]
    });
  });

  it('creates a folder inside another folder', () => {
    api.createChildAnnotationFolder(4, { folderName: 'Blots' }).subscribe(folder => expect(folder.id).toBe(6));
    expectRequest('POST', '/annotation-folders/4/create_child_folder/', { folder_name: 'Blots' }, { id: 6, folder_name: 'Blots' });
  });

  it('lists the annotations of a folder by folder id', () => {
    api.getAnnotationsByFolder(4, { scratched: false }).subscribe();
    expectRequest('GET', '/annotations/by_folder/?folder_id=4&scratched=false', null, { count: 0, results: [] });
  });

  it('crosses out an annotation', () => {
    api.toggleAnnotationScratch(9).subscribe(result => expect(result.scratched).toBeTrue());
    expectRequest('POST', '/annotations/9/toggle_scratch/', {}, { message: 'ok', scratched: true });
  });

  it('sends annotation filters with the names the backend reads', () => {
    api.getAnnotations({ annotationType: 'audio', labGroup: 2, scratched: false }).subscribe();
    expectRequest('GET', '/annotations/?annotation_type=audio&lab_group=2&scratched=false', null, { count: 0, results: [] });
  });

  it('sends folder filters with the names the backend reads', () => {
    api.getAnnotationFolders({ parentFolder: 4, isSharedDocumentFolder: true }).subscribe();
    expectRequest('GET', '/annotation-folders/?parent_folder=4&is_shared_document_folder=true', null, { count: 0, results: [] });
  });

  it('sends permission and remote host filters with the names the backend reads', () => {
    api.getResourcePermissions({ resourceContentType: 7 }).subscribe();
    expectRequest('GET', '/resource-permissions/?resource_content_type=7', null, { count: 0, results: [] });
    api.getRemoteHosts({ hostProtocol: 'https' }).subscribe();
    expectRequest('GET', '/remote-hosts/?host_protocol=https', null, { count: 0, results: [] });
  });

  it('grants several people access in one request', () => {
    api.createBulkPermissions({ users: [3, 4], role: ResourceRole.VIEWER, resourceContentType: 7, resourceObjectId: 9 })
      .subscribe(result => {
        expect(result.created[0].userUsername).toBe('jane.doe');
        expect(result.errors.length).toBe(0);
      });
    expectRequest('POST', '/resource-permissions/bulk_create/',
      { users: [3, 4], role: 'viewer', resource_content_type: 7, resource_object_id: 9 },
      { created: [{ id: 1, user: 3, user_username: 'jane.doe' }], errors: [] });
  });

  it('lists who has access to one resource', () => {
    api.getResourcePermissionsByResource(7, 9).subscribe(list => expect(list[0].userUsername).toBe('jane.doe'));
    expectRequest('GET', '/resource-permissions/by_resource/?resource_content_type=7&resource_object_id=9', null,
      [{ id: 1, user: 3, user_username: 'jane.doe' }]);
  });

  it('checks the connection to a remote host', () => {
    api.testRemoteHostConnection(2).subscribe(result => expect(result.success).toBeTrue());
    expectRequest('POST', '/remote-hosts/2/test_connection/', {}, { success: true, message: 'ok' });
  });

  it('creates a folder with its visibility and snake case fields', () => {
    api.createAnnotationFolder({ folderName: 'Gels', parentFolder: 4, visibility: 'group' }).subscribe();
    expectRequest('POST', '/annotation-folders/', { folder_name: 'Gels', parent_folder: 4, visibility: 'group' }, { id: 6 });
  });

  it('reads annotations back in camel case', () => {
    api.getAnnotations().subscribe(page => {
      expect(page.results[0].annotationType).toBe('audio');
      expect(page.results[0].ownerName).toBe('Jane Doe');
    });
    expectRequest('GET', '/annotations/', null,
      { count: 1, results: [{ id: 9, annotation_type: 'audio', owner_name: 'Jane Doe', visibility: 'private' }] });
  });

  it('uploads a new annotation with the form field names the backend reads', () => {
    const file = new File(['x'], 'note.txt');
    api.createAnnotation({ annotation: 'Note', annotationType: 'file', folder: 4, file }).subscribe();
    const req = httpMock.expectOne(`${API}/annotations/`);
    const body = req.request.body as FormData;
    expect(body.get('annotation_type')).toBe('file');
    expect(body.get('folder')).toBe('4');
    expect(body.get('file')).toEqual(jasmine.any(File));
    expect(body.has('annotationType')).toBeFalse();
    req.flush({ id: 10 });
  });

  it('saves a remote host with snake case fields', () => {
    api.createRemoteHost({ hostName: 'lab.example.org', hostPort: 443, hostProtocol: 'https' }).subscribe();
    expectRequest('POST', '/remote-hosts/', { host_name: 'lab.example.org', host_port: 443, host_protocol: 'https' }, { id: 2 });
  });

  it('changes a permission role with a snake case body', () => {
    api.updateResourcePermission(5, { role: ResourceRole.EDITOR }).subscribe();
    expectRequest('PATCH', '/resource-permissions/5/', { role: 'editor' }, { id: 5 });
  });
});
