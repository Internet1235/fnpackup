import { t } from '@/i18n';

const BASE_URL = process.env.NODE_ENV === 'development' ? `http://localhost:1069` : '';
export const fetchApi = (url,options = {}) => {
    let uri = window.location.href.indexOf('index.cgi')>=0 
    ? `/cgi/ThirdParty/fnpackup/index.cgi${url}?1=1`
    : BASE_URL + url + '?1=1';
    if(options.params){
        uri += '&' + Object.keys(options.params).map(key => `${key}=${options.params[key]}`).join('&');
        delete options.params;
    }
    return fetch(uri ,options);
}
export const xhrApi = (url,params,data,progressFn) => {
    let uri = window.location.href.indexOf('index.cgi')>=0 
    ? `/cgi/ThirdParty/fnpackup/index.cgi${url}?1=1`
    : BASE_URL + url + '?1=1';
    if(params){
        uri += '&' + Object.keys(params).map(key => `${key}=${params[key]}`).join('&');
    }
    
    return new Promise((resolve, reject) => { 
        try {
            const xhr = new XMLHttpRequest();
            xhr.upload.addEventListener('progress', (event) => {
                if (event.lengthComputable && progressFn) {
                    if(event.loaded < event.total){
                        const progress = (event.loaded / event.total) * 100;
                        progressFn(progress);
                    }
                }
            });
            xhr.addEventListener('load', () => {
                if (xhr.status >= 200 && xhr.status < 300) {
                    try {
                        const response = JSON.parse(xhr.responseText);
                        resolve(response);
                    } catch (e) {
                        resolve(xhr.responseText);
                    }
                } else {
                    reject(new Error(t('common.uploadFailed', { status: xhr.status })));
                }
            });
            xhr.addEventListener('error', () => {
                reject(new Error(t('common.networkError')));
            });
            xhr.addEventListener('abort', () => {
                reject(new Error(t('common.uploadCanceled')));
            });
            xhr.open('POST', uri);
            xhr.send(data);
        } catch (error) {
            reject(error);
        }
    });
}

export const fetchSystemVersion = () => {
    return fetchApi('/system/version',{
        method:'GET',
        headers:{'Content-Type':'application/json'}
    }).then(c=>c.text());
}


export const fetchProjectCreate = (data) => { 
    return fetchApi(`/project/create`,{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(data)
    }).then(res => res.text());
}
export const fetchProjectExists = (name) => { 
    return fetchApi(`/project/exists`,{
        params:{name:name},
        method:'GET',
        headers:{'Content-Type':'application/json'},
    }).then(res => res.json());
}
const readPackResponse = async (response) => {
    if(response.ok && response.headers.get('content-type')?.includes('json')){
        const result = await response.json().catch(()=>null);
        if(Array.isArray(result) || (typeof result?.id === 'string' && result.id)){
            return result;
        }
    }
    throw new Error(t('fnpack.packResponseError', { status: response.status }));
}
export const fetchProjectPack = async (name,platform,server,uspace) => {
    const submitted = await fetchApi('/project/pack',{
        params:{name,platform,server,uspace,background:true},
        method:'POST',
    });
    if(submitted.status === 409){
        throw new Error(t('fnpack.packBusy'));
    }
    const job = await readPackResponse(submitted);
    if(Array.isArray(job)) return job;

    let failures = 0;
    for(;;){
        await new Promise(resolve=>setTimeout(resolve, 2000));
        let response;
        try{
            response = await fetchApi('/project/pack/status',{params:{id:job.id},cache:'no-store'});
            const result = await readPackResponse(response);
            if(Array.isArray(result)) return result;
            if(result.id !== job.id) throw new Error(t('fnpack.packResponseError', { status: response.status }));
            failures = 0;
        }catch(error){
            if(response?.status === 404) throw new Error(t('fnpack.packJobGone'));
            if(response && !response.ok && ![502,503,504].includes(response.status)) throw error;
            if(++failures > 3) throw new Error(t('fnpack.packStatusUnavailable', { reason: error.message }));
        }
    }
}
export const fetchProjectBuild = (name,shell) => { 
    return fetchApi(`/project/build`,{
        params:{name:name,shell:shell},
        method:'POST',
        headers:{'Content-Type':'application/json'},
    }).then(res=>res.text());
}


export const fetchFileList = (path,p,ps) => { 
    return fetchApi(`/file/list`,{
        params:{
            path:path,
            p:p,
            ps:ps
        },
        method:'GET',
        headers:{'Content-Type':'application/json'},
    }).then(res=>res.json());
}
export const fetchFileCreate = (path,f)=>{
    return fetchApi(`/file/create`,{
        params:{path:path,f:f},
        method:'POST',
        headers:{'Content-Type':'application/json'},
    }).then(res=>res.text());
}
export const fetchFileRename = (path,path1,f) => { 
    return fetchApi(`/file/rename`,{
        params:{
            path:path,
            path1:path1,
            f:f
        },
        method:'POST',
        headers:{'Content-Type':'application/json'},
    }).then(res=>res.text());
}
export const fetchFileDelete = (path,f) => { 
    return fetchApi(`/file/delete`,{
        params:{
            path:path,
            f:f
        },
        method:'POST',
        headers:{'Content-Type':'application/json'},
    }).then(res=>res.text());
}
export const fetchFileRead = (path) => {
    return fetchApi(`/file/read`,{
        params:{path:path},
        method:'GET',
        headers:{'Content-Type':'application/json'},
    }).then(res => res.text());
}
export const fetchFileWrite = (path,content) => { 
    return fetchApi(`/file/write`,{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
            path:path,
            content:content
        })
    }).then(c=>c.text());
}
export const fetchFileUpload = (path,fpk,formData,progressFn) => { 
    return xhrApi(`/file/upload`,{path:path,fpk:fpk},formData,progressFn);
}


export const fetchPlatform = (name,platform) => { 
    return fetchApi(`/platform/empty`,{
        params:{name:name,platform:platform},
        method:'POST',
        headers:{'Content-Type':'application/json'}
    }).then(c=>c.text());
}


export const fetchAppCenter = async (name,names) => {
    if(/^\/cgi\/ThirdParty\/fnpackup\/index\.cgi(?:\/|$)/.test(window.location.pathname)){
        const requestedNames = (names || '').split(':').filter(Boolean);
        const keyword = requestedNames.length ? '' : (name || '').trim();
        const params = new URLSearchParams({language:'zh'});
        if(keyword) params.set('keyword',keyword);
        const response = await fetch(`/app-center/v1/app/${keyword ? 'search' : 'list'}?${params}`,{
            mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store'
        });
        if(response.ok){
            const result = await response.json();
            if(result.code !== 0) return result;
            if(!Array.isArray(result.data?.list)) throw new Error(t('common.networkError'));
            if(requestedNames.length) result.data.list = result.data.list.filter(app=>requestedNames.includes(app.appName));
            result.source = 'app-center';
            return result;
        }
        if(response.status !== 401 && response.status !== 403) throw new Error(`HTTP ${response.status}`);
    }
    return fetchApi('/app/list',{
        params:{name:encodeURIComponent(name || ''),names:encodeURIComponent(names || '')},
        method:'GET',
        headers:{'Content-Type':'application/json'},
    }).then(res => res.json());
}


export const fetchStaticList = () => { 
    return fetchApi('/static/list',{
        method:'GET',
        headers:{'Content-Type':'application/json'},
    }).then(res => res.json());
}
export const fetchStaticSearch = () => { 
    return fetchApi('/static/search',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
    });
}

export const fetchLoggerList = (text,p = 1,ps = 10,type = 0) => { 
    return fetchApi('/logger/list',{
        params:{text:text || '',p:p,ps:ps,type:type},
        method:'GET',
        headers:{'Content-Type':'application/json'},
    }).then(res => res.json());
}
